const express = require('express');
const cors = require('cors');
require('dotenv').config()
const { MongoClient, ServerApiVersion } = require('mongodb');
const app = express();
const port = process.env.PORT || 3000;

app.use(cors());
app.use(express.json());



const uri = `mongodb+srv://${process.env.DB_USER}:${process.env.DB_PASS}@programmingprojects.a8aga1n.mongodb.net/?retryWrites=true&w=majority&appName=ProgrammingProjects`;

// Create a MongoClient with a MongoClientOptions object to set the Stable API version
const client = new MongoClient(uri, {
  serverApi: {
    version: ServerApiVersion.v1,
    strict: true,
    deprecationErrors: true,
  }
});

async function run() {
  try {
    // Connect the client to the server	(optional starting in v4.7)
    await client.connect();

    const blogsCollection = client.db('blogDB').collection('blogs')
    const wishlistCollection = client.db('blogDB').collection('wishlist');


    //Get all Wishlist

    const { ObjectId } = require('mongodb');

    app.get('/wishlist', async (req, res) => {
      const { userEmail } = req.query;

      if (!userEmail) {
        return res.status(400).json({ message: 'userEmail is required' });
      }

      try {
        const items = await wishlistCollection.find({ userEmail }).toArray();
        const ids = items.map(item => item.blogId);

        const blogs = await blogsCollection.find({ _id: { $in: ids } }).toArray();
        res.json(blogs);
      } catch (err) {
        console.error('Wishlist fetch error:', err);
        res.status(500).json({ message: 'Server error' });
      }
    });


    




    // For All Blogs Search and Category filter

    app.get('/blogs/filter', async (req, res) => {
      try {
        const { category, search } = req.query;

        const query = {};

        if (category && category !== "All") {
          query.category = category;
        }

        if (search) {
          query.title = { $regex: search, $options: "i" };
        }

        const blogs = await blogsCollection.find(query).toArray();
        res.send(blogs);
      } catch (error) {
        console.error("Error in /blogs/filter:", error);
        res.status(500).send({ message: "Internal Server Error" });
      }
    });


    // Add blog & All blogs

    app.get('/blogs', async (req, res) => {
      const result = await blogsCollection.find().toArray();
      res.send(result);
    })


    app.post('/blogs', async (req, res) => {
      const addBlog = req.body;
      console.log(addBlog);
      const result = await blogsCollection.insertOne(addBlog);
      res.send(result);

    })

    // Recent Blog
    app.get('/blogs/recent', async (req, res) => {
      try {
        const result = await blogsCollection
          .find()
          .sort({ _id: -1 })
          .limit(6)
          .toArray();
        res.send(result);
      } catch (error) {
        console.error('Error fetching recent blogs:', error);
        res.status(500).send({ message: 'Internal Server Error' });
      }
    });


    const { ObjectId } = require('mongodb');

    app.get('/blogs/:id', async (req, res) => {
      const id = req.params.id;
      try {
        const blog = await blogsCollection.findOne({ _id: new ObjectId(id) });
        res.send(blog);
      } catch (error) {
        res.status(500).send({ message: 'Invalid blog ID', error });
      }
    });







    // Server Check

    // Send a ping to confirm a successful connection
    await client.db("admin").command({ ping: 1 });
    console.log("Pinged your deployment. You successfully connected to MongoDB!");
  } finally {
    // Ensures that the client will close when you finish/error
    // await client.close();
  }
}
run().catch(console.dir);


app.get('/', (req, res) => {
  res.send('Blogify server is working')
});

app.listen(port, () => {
  console.log(`Blogify server is running on port ${port}`);

})