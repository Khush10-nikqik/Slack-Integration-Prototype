/**
 * Database Connection Manager
 * 
 * This module provides a singleton pattern for managing MongoDB connections
 * in a Next.js serverless environment. It ensures that only one database
 * connection is created per function invocation and reuses existing connections.
 * 
 * Features:
 * - Connection pooling and caching
 * - Singleton pattern for serverless environments
 * - Environment-based configuration
 * - Error handling for missing configuration
 * - Global connection state management
 * 
 * Architecture:
 * - Uses global object to cache connection between function invocations
 * - Prevents multiple connections in serverless environments
 * - Handles connection initialization and reuse
 */

import mongoose from "mongoose";

// Database configuration from environment variables
const MONGODB_URI = process.env.MONGODB_URI;

// Validate that MongoDB URI is configured
if (!MONGODB_URI) {
  throw new Error("Please define MONGODB_URI in .env.local");
}

// Use global object to cache connection in serverless environments
// This prevents creating multiple connections per function invocation
let cached = global.mongoose;

// Initialize cached connection object if not exists
if (!cached) {
  cached = global.mongoose = { conn: null, promise: null };
}

/**
 * Establishes and returns a MongoDB database connection
 * 
 * This function implements a singleton pattern to ensure only one database
 * connection is created and reused across function invocations in serverless
 * environments like Next.js API routes.
 * 
 * @returns {Promise<mongoose.Connection>} Active MongoDB connection
 */
export async function connectDB() {
  // Return existing connection if already established
  if (cached.conn) return cached.conn;

  // Create connection promise if not exists
  if (!cached.promise) {
    cached.promise = mongoose.connect(MONGODB_URI).then((mongoose) => {
      return mongoose;
    });
  }

  // Wait for connection to be established and cache it
  cached.conn = await cached.promise;
  return cached.conn;
}
