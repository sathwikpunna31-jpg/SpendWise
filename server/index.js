import app, { connectDB } from '../api/index.js';

const PORT = process.env.PORT || 4000;

async function start() {
  await connectDB();
  console.log('Connected to MongoDB Atlas.');
  app.listen(PORT, '0.0.0.0', () => {
    console.log(`SpendWise API listening on port ${PORT}`);
  });
}

start().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
