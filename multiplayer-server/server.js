const WebSocket = require('ws');

const PORT = process.env.PORT || 8080;
const server = new WebSocket.Server({ port: PORT, host: '0.0.0.0' });
console.log(`Сервер запущен на порту ${PORT}`);

let players = {};

server.on('connection', (ws) => {
    const id = Math.random().toString(36).substr(2, 9);
    players[id] = {
        id,
        position: { x: 2, y: 1.6, z: 2 },
        yaw: 0, pitch: 0, health: 100,
        fireCooldown: 0,
        ws
    };

    ws.send(JSON.stringify({
        type: 'init',
        id,
        players: Object.values(players).map(p => ({
            id: p.id, position: p.position, yaw: p.yaw, pitch: p.pitch, health: p.health
        })),
        enemies: []
    }));

    broadcast({ type: 'playerJoined', id, position: players[id].position }, id);

    ws.on('message', (data) => {
        const msg = JSON.parse(data);
        const player = players[id];
        if (!player || msg.type !== 'input') return;
        // Упрощённое движение (вы можете заменить на полноценную логику)
        if (msg.keys) {
            const speed = msg.keys.sprint ? 15 : 8;
            const move = { x: 0, z: 0 };
            const fwd = { x: -Math.sin(player.yaw), z: -Math.cos(player.yaw) };
            const right = { x: Math.cos(player.yaw), z: -Math.sin(player.yaw) };
            if (msg.keys.forward) { move.x += fwd.x; move.z += fwd.z; }
            if (msg.keys.backward) { move.x -= fwd.x; move.z -= fwd.z; }
            if (msg.keys.left) { move.x -= right.x; move.z -= right.z; }
            if (msg.keys.right) { move.x += right.x; move.z += right.z; }
            const len = Math.hypot(move.x, move.z);
            if (len > 0) { move.x /= len; move.z /= len; }
            player.position.x += move.x * speed * 0.05;
            player.position.z += move.z * speed * 0.05;
        }
        if (msg.mouse) {
            player.yaw -= msg.mouse.dx * 0.002;
            player.pitch -= msg.mouse.dy * 0.002;
            player.pitch = Math.max(-Math.PI/2.2, Math.min(Math.PI/2.2, player.pitch));
        }
    });

    ws.on('close', () => {
        delete players[id];
        broadcast({ type: 'playerLeft', id });
    });
});

function broadcast(msg, excludeId = null) {
    const data = JSON.stringify(msg);
    Object.values(players).forEach(p => {
        if (p.id !== excludeId && p.ws.readyState === WebSocket.OPEN) {
            p.ws.send(data);
        }
    });
}

setInterval(() => {
    broadcast({
        type: 'gameState',
        players: Object.values(players).map(p => ({
            id: p.id, position: p.position, yaw: p.yaw, pitch: p.pitch, health: p.health
        }))
    });
}, 50);