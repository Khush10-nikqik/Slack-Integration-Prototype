import { connectDB } from "../../../lib/db";
import Task from "../../../lib/models/task";

// Store active SSE connections
const connections = new Map();

export default async function handler(req, res) {
    if (req.method !== "GET") {
        return res.status(405).json({ error: "Method not allowed" });
    }

    // Enable SSE
    res.writeHead(200, {
        'Content-Type': 'text/event-stream',
        'Cache-Control': 'no-cache',
        'Connection': 'keep-alive',
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Headers': 'Cache-Control'
    });

    const { tenantId, workspaceId, userId } = req.query;
    const connectionId = `${tenantId}-${workspaceId}-${userId}`;
    
    console.log("🔗 SSE connection established:", connectionId);

    // Store connection
    connections.set(connectionId, res);

    // Send initial connection message
    res.write(`data: ${JSON.stringify({ type: 'connected', message: 'Real-time updates enabled' })}\n\n`);

    // Handle connection close
    req.on('close', () => {
        console.log("❌ SSE connection closed:", connectionId);
        connections.delete(connectionId);
    });

    // Keep connection alive
    const heartbeat = setInterval(() => {
        if (connections.has(connectionId)) {
            res.write(`data: ${JSON.stringify({ type: 'heartbeat' })}\n\n`);
        } else {
            clearInterval(heartbeat);
        }
    }, 30000); // Send heartbeat every 30 seconds
}

// Function to broadcast task updates to relevant users
export function broadcastTaskUpdate(taskData, action = 'created') {
    const message = {
        type: 'task_update',
        action,
        task: taskData,
        timestamp: new Date().toISOString()
    };

    console.log("📡 Broadcasting task update:", {
        action,
        taskId: taskData.taskId,
        tenantId: taskData.tenantId,
        workspaceId: taskData.workspaceId
    });

    // Send to all connections in the same workspace
    for (const [connectionId, response] of connections.entries()) {
        const [tenantId, workspaceId, userId] = connectionId.split('-');
        
        // Send to users in the same workspace
        if (tenantId === taskData.tenantId.toString() && 
            workspaceId === taskData.workspaceId.toString()) {
            
            try {
                response.write(`data: ${JSON.stringify(message)}\n\n`);
                console.log("✅ Sent update to connection:", connectionId);
            } catch (error) {
                console.error("❌ Failed to send update to connection:", connectionId, error);
                connections.delete(connectionId);
            }
        }
    }
}

// Function to broadcast to specific user
export function broadcastToUser(userId, tenantId, workspaceId, message) {
    const connectionId = `${tenantId}-${workspaceId}-${userId}`;
    const response = connections.get(connectionId);
    
    if (response) {
        try {
            response.write(`data: ${JSON.stringify({ ...message, timestamp: new Date().toISOString() })}\n\n`);
            console.log("✅ Sent message to user:", userId);
        } catch (error) {
            console.error("❌ Failed to send message to user:", userId, error);
            connections.delete(connectionId);
        }
    }
}
