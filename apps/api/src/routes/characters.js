import { Router } from 'express';
import { supabase } from '../db/supabase.js';
import { requireAuth } from '../middleware/auth.js';

const router = Router();


// GET /characters
router.get('/', requireAuth, async (req, res) => {
  const { data, error } = await supabase
    .from('characters')
    .select('*')
    .eq('owner_id', req.user.id);

  if (error) {
    return res.status(500).json({ status: 'error', message: error.message });
  }

  res.json({ characters: data });
});


// POST /characters
router.post('/', requireAuth, async (req, res) => {
  const { name } = req.body;

  const { data, error } = await supabase
    .from('characters')
    .insert({ name, owner_id: req.user.id })
    .select()
    .single();

  if (error) {
    console.error('Error creating character:', error);
    return res.status(500).json({ status: 'error', message: error.message });
  }

  // Crear las tablas relacionadas con valores por defecto
  await supabase.from('character_ability_scores').insert({ character_id: data.id });
  await supabase.from('character_combat').insert({ character_id: data.id });
  await supabase.from('character_saving_throws').insert({ character_id: data.id });
  await supabase.from('character_inventory').insert({ character_id: data.id, name: 'Monedero', quantity: 1, bulk: 0 });

  res.status(201).json({ character: data });
});


// GET /characters/:id
router.get('/:id', requireAuth, async (req, res) => {
  const { id } = req.params;
  const { data, error } = await supabase
    .from('characters')
    .select(`
      *,
      character_ability_scores(*),
      character_combat(*),
      character_saving_throws(*),
      character_skills(*),
      character_weapons(*),
      character_conditions(*),
      character_inventory(*),
      character_spellcasting(
        *,
        character_spell_slots(*),
        character_spells(*)
      )
    `)
    .eq('id', id)
    .eq('owner_id', req.user.id)
    .single();

  if (error) {
    return res.status(404).json({ status: 'error', message: 'Character not found' });
  }

  res.json({ character: data });
});


// PATCH /characters/:id
router.patch('/:id', requireAuth, async (req, res) => {
  const { id } = req.params;
  console.log('PATCH character:', id, 'body:', req.body);
  const { character_combat, character_ability_scores, character_saving_throws, character_spellcasting, ...characterFields } = req.body;

  
  // Actualizar characters si hay campos
  if (Object.keys(characterFields).length > 0) {
    const { error } = await supabase
      .from('characters')
      .update(characterFields)
      .eq('id', id)
      .eq('owner_id', req.user.id);
    if (error) return res.status(404).json({ status: 'error', message: error.message });
  }

  // Actualizar character_combat si hay campos
  if (character_combat) {
    await supabase.from('character_combat').update(character_combat).eq('character_id', id);
  }

  // Actualizar character_ability_scores si hay campos
  if (character_ability_scores) {
    await supabase.from('character_ability_scores').update(character_ability_scores).eq('character_id', id);
  }

  // Actualizar character_saving_throws si hay campos
  if (character_saving_throws) {
    await supabase.from('character_saving_throws').update(character_saving_throws).eq('character_id', id);
  }

  if (character_spellcasting) {
  await supabase.from('character_spellcasting').update(character_spellcasting).eq('character_id', id);
 }

  // Devolver el personaje completo actualizado
  const { data, error } = await supabase
    .from('characters')
    .select(`*, character_ability_scores(*), character_combat(*), character_saving_throws(*), character_skills(*), character_weapons(*), character_conditions(*)`)
    .eq('id', id)
    .eq('owner_id', req.user.id)
    .single();

  if (error) return res.status(404).json({ status: 'error', message: error.message });

  res.json({ character: data });
});


// DELETE /characters/:id   
router.delete('/:id', requireAuth, async (req, res) => {
  const { id } = req.params;
  const { error } = await supabase.from('characters').delete().eq('id', id).eq('owner_id', req.user.id);

  if (error) {
    return res.status(404).json({ status: 'error', message: 'Character not found or delete failed' });
  }

  res.status(204).send();
});

export default router;