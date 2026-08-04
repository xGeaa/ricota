import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import { supabase } from './db/supabase.js';
import authRouter from './routes/auth.js';
import charactersRouter from './routes/characters.js';
import { requireAuth } from './middleware/auth.js';
import sessionsRouter from './routes/sessions.js';


const app = express();
const PORT = process.env.PORT ?? 3000;

app.use(cors());
app.use(express.json());
app.use('/auth', authRouter);
app.use('/characters', charactersRouter);
app.use('/sessions', sessionsRouter);


app.get('/health', requireAuth, async (_req, res) => {
  const { count, error } = await supabase
    .from('characters')
    .select('*', { count: 'exact', head: true });

  if (error) {
    return res.status(500).json({ status: 'error', message: error.message });
  }

  res.json({ status: 'ok', project: 'ricota-api', characters_count: count });
});

app.listen(PORT, () => {
  console.log(`Ricota API running on port ${PORT}`);
});