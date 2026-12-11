import { get, put } from '@vercel/blob';

const FILE_PATH = 'planner.json';

export default async function handler(request, response) {
  response.setHeader('Cache-Control', 'no-store, private');
  try {
    if (request.method === 'GET') {
      const file = await get(FILE_PATH, { access: 'private' });
      if (!file) return response.status(200).json({ planner: null });
      const planner = await new Response(file.stream).json();
      return response.status(200).json({ planner });
    }

    if (request.method === 'PUT') {
      const planner = request.body;
      if (!planner || typeof planner !== 'object' || !planner.tasks || !planner.completed || typeof planner.day !== 'string') {
        return response.status(400).json({ error: 'Invalid planner JSON' });
      }
      const json = JSON.stringify(planner);
      if (Buffer.byteLength(json, 'utf8') > 1_000_000) return response.status(413).json({ error: 'Planner file is too large' });
      await put(FILE_PATH, json, {
        access: 'private',
        allowOverwrite: true,
        addRandomSuffix: false,
        contentType: 'application/json',
        cacheControlMaxAge: 60,
      });
      return response.status(200).json({ saved: true });
    }

    response.setHeader('Allow', 'GET, PUT');
    return response.status(405).json({ error: 'Method not allowed' });
  } catch (error) {
    console.error('Planner storage request failed:', error);
    return response.status(500).json({ error: 'Private planner storage is unavailable' });
  }
}
