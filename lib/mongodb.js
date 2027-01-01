import mongoose from "mongoose";

const cached = globalThis.__gpsMongooseCache || {
  conn: null,
  promise: null,
};

globalThis.__gpsMongooseCache = cached;

export function getMongoConfig() {
  const uri = process.env.MONGODB_URI;
  const dbName = process.env.MONGODB_DB_NAME || undefined;
  const vectorIndexName =
    process.env.MONGODB_VECTOR_INDEX_NAME || "product_image_embedding_index";

  return { uri, dbName, vectorIndexName };
}

export async function connectToDatabase() {
  if (cached.conn && mongoose.connection.readyState === 1) {
    return cached.conn;
  }

  const { uri, dbName } = getMongoConfig();
  if (!uri) {
    const error = new Error(
      "MONGODB_URI environment variable is not configured."
    );
    error.code = "MISSING_MONGODB_URI";
    throw error;
  }

  if (!cached.promise) {
    const options = {
      bufferCommands: false,
      maxPoolSize: 10,
      serverSelectionTimeoutMS: 8000,
    };
    if (dbName) {
      options.dbName = dbName;
    }

    cached.promise = mongoose
      .connect(uri, options)
      .then((mongooseInstance) => mongooseInstance)
      .catch((err) => {
        cached.promise = null;
        throw err;
      });
  }

  cached.conn = await cached.promise;
  return cached.conn;
}

export async function disconnectFromDatabase() {
  if (cached.conn) {
    await mongoose.disconnect();
    cached.conn = null;
    cached.promise = null;
  }
}
