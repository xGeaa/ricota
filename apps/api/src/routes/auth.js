import { Router } from 'express';
import { supabase } from '../db/supabase.js';

const router = Router();

router.post('/signup', async (req, res) => {
  const { email, password, username } = req.body;

  const { data, error } = await supabase.auth.signUp({ email, password });

  if (error) {
    return res.status(400).json({ status: 'error', message: error.message });
  }

  const { error: insertError } = await supabase
    .from('users')
    .insert({ id: data.user.id, username });

  if (insertError) {
    return res.status(400).json({ status: 'error', message: insertError.message });
  }

  res.json({ user: data.user, session: data.session });
});

router.post('/login', async (req, res) => {
  const { email, password } = req.body;

  const { data, error } = await supabase.auth.signInWithPassword({ email, password });

  if (error) {
    return res.status(400).json({ status: 'error', message: error.message });
  }

  res.json({ user: data.user, session: data.session });
});

export default router;