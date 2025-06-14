const express = require('express');
const cors = require('cors');
require('dotenv').config()
const { MongoClient, ServerApiVersion, ObjectId } = require('mongodb');

const admin = require("firebase-admin");
const decoded = Buffer.from(process.env.FB_SERVICE_KEY, 'base64').toString('utf8')
const serviceAccount = JSON.parse(decoded);

const app = express();
const port = process.env.PORT || 3000;

// middleware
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




admin.initializeApp({
  credential: admin.credential.cert(serviceAccount)
});


const verifyFirebaseToken = async (req, res, next) => {
  const authHeader = req.headers?.authorization;

  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).send({ message: 'Unauthorized access' })
  }

  const token = authHeader.split(' ')[1];

  try {
    const decoded = await admin.auth().verifyIdToken(token);
    console.log('decoded token', decoded);
    req.decoded = decoded;
    next();
  }
  catch (error) {
    return res.status(401).send({ message: 'Unauthorized access' })
  }
}

async function run() {
  try {
    // Connect the client to the server	(optional starting in v4.7)
    // await client.connect();

    const blogsCollection = client.db('blogDB').collection('blogs')
    const wishlistCollection = client.db('blogDB').collection('wishlist');
    const commentsCollection = client.db('blogDB').collection('comments');

    // Update Blog PUT

    app.put('/blogs/:id',verifyFirebaseToken, async (req, res) => {
      const id = req.params.id;
      const userEmail = req.decoded.email;
      const updated = req.body;
      const filter = { _id: new ObjectId(id), user_email: userEmail };
      const updateDoc = {
        $set: {
          title: updated.title,
          imageUrl: updated.imageUrl,
          category: updated.category,
          shortDescription: updated.shortDescription,
          longDescription: updated.longDescription,
          email: updated.email,
          updatedAt: new Date()
        }
      };
      const result = await blogsCollection.updateOne(filter, updateDoc);
      res.json(result);
    });


    //Get Comment
    app.get('/comments', async (req, res) => {
      const blogId = req.query.blogId;
      const comments = await commentsCollection.find({ blogId }).sort({ _id: -1 }).toArray();
      res.send(comments);
    });


    // POST Comment
    app.post('/comments', async (req, res) => {
      const { blogId, text, userName, userPhoto } = req.body;
      const result = await commentsCollection.insertOne({
        blogId,
        text,
        userName,
        userPhoto,
        createdAt: new Date()
      });
      res.send(result);
    });


    //Get all Wishlist


    app.get('/wishlist', verifyFirebaseToken, async (req, res) => {
      const { userEmail } = req.query;

      if (userEmail !== req.decoded.email){
        return res.status(403).message({message: 'forbidden'})
      }


      if (!userEmail) {
        return res.json({ message: 'userEmail is required' });
      }
      const items = await wishlistCollection.find({ userEmail }).toArray();
      const ids = items.map(item => item.blogId);

      const blogs = await blogsCollection.find({ _id: { $in: ids } }).toArray();
      res.json(blogs);

    });


    // Add Wishlist

    app.post('/wishlist', async (req, res) => {
      const { blogId, userEmail } = req.body;

      if (!blogId || !userEmail) {
        return res.json({ message: 'Missing blogId or userEmail' });
      }
      const exists = await wishlistCollection.findOne({
        blogId: new ObjectId(blogId),
        userEmail
      });

      if (exists) {
        return res.json({ message: 'Already added' });
      }

      const result = await wishlistCollection.insertOne({
        blogId: new ObjectId(blogId),
        userEmail,
        addedAt: new Date()
      });

      res.json(result);
    });


    // Delete blog api for wishlist

    app.delete('/wishlist', async (req, res) => {
      const { blogId, userEmail } = req.body;

      if (!blogId || !userEmail) {
        return res.json({ message: 'Missing blogId or userEmail' });
      }

      try {
        const result = await wishlistCollection.deleteOne({
          blogId: new ObjectId(blogId),
          userEmail
        });

        if (result.deletedCount === 0) {
          return res.json({ message: 'Not found' });
        }

        res.json({ message: 'Removed from wishlist' });
      } catch (err) {
        console.error('Remove wishlist error:', err);
        res.json({ message: 'Server error' });
      }
    });




    // For All Blogs Search and Category filter

    app.get('/blogs/filter', async (req, res) => {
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

    });


    // Add blog & All blogs

    app.get('/blogs', async (req, res) => {
      const result = await blogsCollection.find().toArray();
      res.send(result);
    })


    app.post('/blogs', verifyFirebaseToken, async (req, res) => {
      const addBlog = req.body;
      const userEmail = req.decoded.email;
      console.log(addBlog);
      const result = await blogsCollection.insertOne({...addBlog, user_email: userEmail});
      res.send(result);

    })

    // Recent Blog
    app.get('/blogs/recent', async (req, res) => {
      const result = await blogsCollection
        .find()
        .sort({ _id: -1 })
        .limit(6)
        .toArray();
      res.send(result);
    });




    app.get('/blogs/:id', async (req, res) => {
      const id = req.params.id;
      const blog = await blogsCollection.findOne({ _id: new ObjectId(id) });

      const { title, imageUrl, category, shortDescription, longDescription, email } = blog || {};

      res.json({
        _id: blog?._id,
        title,
        imageUrl,
        category,
        shortDescription,
        longDescription,
        email,
      });
    });




    // Server Check

    // Send a ping to confirm a successful connection
    // await client.db("admin").command({ ping: 1 });
    // console.log("Pinged your deployment. You successfully connected to MongoDB!");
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