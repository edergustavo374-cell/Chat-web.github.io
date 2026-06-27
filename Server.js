const express = require('express');
const http = require('http');
const { Server } = require('socket.io');

const app = express();
const server = http.createServer(app);
// Aumentamos el límite de tamaño para poder recibir fotos y videos sin problemas
const io = new Server(server, {
    maxHttpBufferSize: 1e8 // 100 MB
});

// Guardamos objetos de usuario: { socketId: { username, avatar, bio } }
let activeUsers = {};

app.use(express.static('public'));

io.on('connection', (socket) => {
    
    // Registrar o recuperar sesión
    socket.on('register-user', ({ username, avatar, bio }) => {
        // Verificar si el nombre está ocupado por ALGUIEN MÁS (otro socket)
        const nameExists = Object.entries(activeUsers).some(([id, user]) => user.username === username && id !== socket.id);
        
        if (nameExists) {
            socket.emit('registration-result', { success: false, message: 'Este nombre ya está en uso.' });
        } else {
            activeUsers[socket.id] = { username, avatar, bio };
            socket.emit('registration-result', { success: true, user: activeUsers[socket.id] });
            
            // Enviar lista actualizada a todos
            io.emit('update-users', Object.values(activeUsers));
        }
    });

    // Actualizar perfil sobre la marcha
    socket.on('update-profile', ({ avatar, bio }) => {
        if (activeUsers[socket.id]) {
            activeUsers[socket.id].avatar = avatar;
            activeUsers[socket.id].bio = bio;
            io.emit('update-users', Object.values(activeUsers));
        }
    });

    // Manejar mensajes privados (Texto o Multimedia)
    socket.on('send-private-message', ({ toUser, message, file, fileType }) => {
        const fromUser = activeUsers[socket.id]?.username;
        const targetSocketId = Object.keys(activeUsers).find(key => activeUsers[key].username === toUser);
        
        if (targetSocketId) {
            io.to(targetSocketId).emit('receive-private-message', {
                from: fromUser,
                message: message,
                file: file,       // Base64 del archivo
                fileType: fileType // 'image' o 'video'
            });
        }
    });

    socket.on('disconnect', () => {
        delete activeUsers[socket.id];
        io.emit('update-users', Object.values(activeUsers));
    });
});

server.listen(3000, () => {
    console.log('Servidor WhatsApp Clone corriendo en el puerto 3000');
});

