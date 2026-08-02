import { Router } from 'express';
import { supabase } from '../db/supabase.js';
import { requireAuth } from '../middleware/auth.js';

const router = Router();


// GET /characters
router.get('/', requireAuth, async (req, res) => {
  const { data, error } = await supabase.from('characters').select('*').eq('owner_id', req.user.id);

  if (error) {
    return res.status(500).json({ status: 'error', message: error.message });
  }

  res.json({ characters: data });
});


// POST /characters
router.post('/', requireAuth, async (req, res) => {
    const {name} = req.body;
    const { data, error } = await supabase.from('characters').insert({ name, owner_id: req.user.id }).select().single();
  
    if (error) {
      return res.status(500).json({ status: 'error', message: error.message });
    }
  
    res.status(201).json({ character: data });
  });


// GET /characters/:id
router.get('/:id', requireAuth, async (req, res) => {
  const { id } = req.params;
  const { data, error } = await supabase.from('characters').select('*').eq('id', id).eq('owner_id', req.user.id).single();

  if (error) {
    return res.status(404).json({ status: 'error', message: 'Character not found' });
  }

  res.json({ character: data });
});


// PATCH /characters/:id
router.patch('/:id', requireAuth, async (req, res) => {
  const { id } = req.params;
  const { data, error } = await supabase
    .from('characters')
    .update(req.body)
    .eq('id', id)
    .eq('owner_id', req.user.id)
    .select()
    .single();

  if (error) {
    return res.status(404).json({ status: 'error', message: 'Character not found or update failed' });
  }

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