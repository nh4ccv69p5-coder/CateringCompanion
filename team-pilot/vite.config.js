import { defineConfig } from 'vite';
import { inviteHandler } from './api/invite.js';

export default defineConfig({
  plugins:[{ name:'team-pilot-local-api', configureServer(server) {
    server.middlewares.use('/api/invite', async (req, res) => {
      let raw = '';
      for await (const chunk of req) {
        raw += chunk;
        if (raw.length > 4096) { res.statusCode = 413; return res.end(); }
      }
      try { req.body = raw ? JSON.parse(raw) : null; }
      catch { res.statusCode = 400; return res.end(); }
      res.status = code => { res.statusCode = code; return res; };
      res.json = body => { res.setHeader('Content-Type','application/json'); res.end(JSON.stringify(body)); };
      await inviteHandler()(req, res);
    });
  }}],
});
