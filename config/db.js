const { MongoClient, ServerApiVersion } = require("mongodb");
const uri = process.env.MONGODB_URI;
const client = new MongoClient(uri, {
  serverApi: {
    version: ServerApiVersion.v1,
    strict: true,
    deprecationErrors: true,
  },
});
let db;
const connectDB = async () => {
  try {
    await client.connect();
    db = client.db("learnhub");
    await client.db("admin").command({ ping: 1 });
    console.log("Mongodb connected successfully!");
    return db;
  } catch (error) {
    console.error("Mongodb connection failed", error);
    process.exit(1);
  }
};
module.exports={connectDB}