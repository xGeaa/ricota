import { Router } from 'express';
import { supabase } from '../db/supabase.js';
import { requireAuth } from '../middleware/auth.js';

const router = Router();

// POST /sessions — el GM crea una sesión
router.post('/', requireAuth, async (req, res) => {
  const { name } = req.body;

  // Generar un código de invitación corto aleatorio
  const invite_code = Math.random().toString(36).substring(2, 7).toUpperCase();

  const { data, error } = await supabase
    .from('sessions')
    .insert({ name, gm_id: req.user.id, invite_code })
    .select()
    .single();

  if (error) return res.status(500).json({ status: 'error', message: error.message });

  res.status(201).json({ session: data });
});

// POST /sessions/join — un jugador se une con código y personaje
router.post('/join', requireAuth, async (req, res) => {
  const { invite_code, character_id } = req.body;

  // Buscar la sesión por código
  const { data: session, error: sessionError } = await supabase
    .from('sessions')
    .select('*')
    .eq('invite_code', invite_code)
    .single();

  if (sessionError) return res.status(404).json({ status: 'error', message: 'Session not found' });

  // Unirse a la sesión
  const { data, error } = await supabase
    .from('session_members')
    .insert({ session_id: session.id, user_id: req.user.id, character_id })
    .select()
    .single();

  if (error) return res.status(500).json({ status: 'error', message: error.message });

  res.status(201).json({ session, member: data });
});

// GET /sessions/:id — obtener sesión con todos los personajes
router.get('/:id', requireAuth, async (req, res) => {
  const { id } = req.params;
  console.log('GET session:', id, 'user:', req.user.id);

  const { data, error } = await supabase
    .from('sessions')
    .select(`
      *,
      session_members(
        *,
        characters(
          *,
          character_ability_scores(*),
          character_combat(*),
          character_saving_throws(*)
        )
      )
    `)
    .eq('id', id)
    .single();

  console.log('data:', data, 'error:', error);

  if (error) return res.status(404).json({ status: 'error', message: 'Session not found' });

  res.json({ session: data });
});

export default router;