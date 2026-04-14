require('../load-env');

const http = require('http');
const { createApp } = require('./app');
const { attachSocket } = require('./socket');

const PORT = process.env.PORT || 3000;
const app = createApp();
const server = http.createServer(app);

attachSocket(server);

server.listen(PORT, () => {
  console.log(`API + Socket.IO listening on http://localhost:${PORT}`);
});
