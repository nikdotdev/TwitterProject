const cookieParser = require("cookie-parser");
const express = require("express");
const app = express();
const userModel = require("./models/user");
const postModel = require("./models/post");
const jwt = require("jsonwebtoken");
const bcrypt = require("bcrypt");
const JWT_SECRET = "wannaknowmypassword";
const upload = require("./config/multerconfig");
const path = require("path");

app.set("view engine", "ejs");
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(express.static(path.join(__dirname, "public")));
app.use(cookieParser());

app.get("/", (req, res) => {
  res.render("index");
});

app.get("/profile/upload", function (req, res) {
  res.render("profileupload");
});

app.post(
  "/upload",
  isLoggedIn,
  upload.single("image"),
  async function (req, res) {
    const user = await userModel.findOne({
      email: req.user.email,
    });
    user.profilepic = req.file.filename;
    await user.save();
    res.redirect("/profile");
  }
);

app.post("/register", async (req, res) => {
  let { username, name, email, password, age } = req.body;

  let user = await userModel.findOne({
    email,
  });
  if (user) {
    res.status(500).send("User already registered!");
  }
  bcrypt.genSalt(10, (err, salt) => {
    bcrypt.hash(password, salt, async (err, hash) => {
      let createdUser = await userModel.create({
        username,
        name,
        email,
        password: hash,
        age,
      });

      let token = jwt.sign({ email, userid: createdUser._id }, JWT_SECRET);
      res.cookie("token", token);
      res.send("u are registed!");
    });
  });
});

app.get("/login", function (req, res) {
  res.render("login");
});

app.get("/profile", isLoggedIn, async function (req, res) {
  let user = await userModel
    .findOne({
      email: req.user.email,
    })
    .populate("posts");
  res.render("profile", {
    user,
    isSelf: true,
    isFollowing: false,
    currentUserId: req.user.userid,
  });
});

app.get("/home", isLoggedIn, async (req, res) => {

  const currentUser = await userModel.findById(req.user.userid);
  if (!currentUser) return res.redirect("/login");

  const followingIds = Array.isArray(currentUser.following)
    ? currentUser.following
    : [];

  const followingIdsFiltered = (followingIds || []).filter(
    (id) => id.toString() !== currentUser._id.toString()
  );

  const feedPosts = await postModel
    .find({ user: { $in: followingIdsFiltered } })
    .populate("user", "name username profilepic")
    .sort({ date: -1 });

  const postsForView = feedPosts.map((p) => {
    const po = p.toObject ? p.toObject() : p;

    po.author = po.user || po.author || null;
    return po;
  });

  res.render("home", {
    user: currentUser,
    posts: postsForView,
  });
});

app.get("/users", isLoggedIn, async function (req, res) {
  const users = await userModel.find({ _id: { $ne: req.user.userid } });
  res.render("users", { users });
});

app.get("/users/:id", isLoggedIn, async function (req, res) {
  const other = await userModel.findById(req.params.id).populate("posts");
  if (!other) return res.redirect("/users");
  const me = await userModel.findById(req.user.userid);
  const isSelf = me._id.equals(other._id);
  const isFollowing =
    me.following && me.following.some((f) => f.equals(other._id));
  res.render("profile", {
    user: other,
    isSelf,
    isFollowing,
    currentUserId: req.user.userid,
  });
});

app.get("/follow/:id", isLoggedIn, async function (req, res) {
  const target = await userModel.findById(req.params.id);
  const me = await userModel.findById(req.user.userid);
  if (!target || !me) return res.redirect("/users");

  const followingIndex = me.following
    ? me.following.findIndex((f) => f.equals(target._id))
    : -1;
  if (followingIndex === -1) {

    me.following = me.following || [];
    target.followers = target.followers || [];
    me.following.push(target._id);
    target.followers.push(me._id);
  } else {

    me.following.splice(followingIndex, 1);
    const followerIndex = target.followers
      ? target.followers.findIndex((f) => f.equals(me._id))
      : -1;
    if (followerIndex !== -1) target.followers.splice(followerIndex, 1);
  }

  await me.save();
  await target.save();
  res.redirect("/users/" + req.params.id);
});

app.get("/users/:id/followers", isLoggedIn, async function (req, res) {
  const u = await userModel.findById(req.params.id).populate("followers");
  if (!u) return res.redirect("/users");
  res.render("follow_list", {
    title: u.name + "'s Followers",
    users: u.followers,
  });
});

app.get("/users/:id/following", isLoggedIn, async function (req, res) {
  const u = await userModel.findById(req.params.id).populate("following");
  if (!u) return res.redirect("/users");
  res.render("follow_list", {
    title: u.name + "'s Following",
    users: u.following,
  });
});

app.post("/login", async (req, res) => {
  let { email, password } = req.body;
  let user = await userModel.findOne({ email });
  if (!user) {
    return res.status(500).send("something went wrong!");
  }
  bcrypt.compare(password, user.password, function (err, result) {
    if (result) {
      let token = jwt.sign({ email: user.email, userid: user._id }, JWT_SECRET);
      res.cookie("token", token);
      res.status(200).redirect("/profile");
    } else {
      res.redirect("login");
    }
  });
});

app.get("/likes/:id", isLoggedIn, async function (req, res) {
  let post = await postModel
    .findOne({
      _id: req.params.id,
    })
    .populate("user");
  if (post.likes.indexOf(req.user.userid) === -1) {
    post.likes.push(req.user.userid);
  } else {
    post.likes.splice(post.likes.indexOf(req.user.userid), 1);
  }
  await post.save();

  const referer = req.get("referer") || req.get("referrer");
  if (referer) {
    return res.redirect(referer);
  }
  res.redirect("/profile");
});

app.get("/edit/:id", isLoggedIn, async function (req, res) {

  let post = await postModel.findOne({ _id: req.params.id }).populate("user");
  if (!post) return res.redirect("/profile");
  if (!post.user || !post.user._id) return res.redirect("/profile");
  if (!post.user._id.equals(req.user.userid)) {
    return res.redirect("/profile");
  }
  res.render("edit", { post });
});

app.get("/delete/:id", isLoggedIn, async function (req, res) {
  const post = await postModel.findById(req.params.id);
  if (!post) return res.redirect("/profile");
  if (!post.user.equals(req.user.userid)) {
    return res.redirect("/profile");
  }

  const owner = await userModel.findById(req.user.userid);
  if (owner) {
    owner.posts = (owner.posts || []).filter((p) => !p.equals(post._id));
    await owner.save();
  }

  await postModel.deleteOne({ _id: post._id });
  res.redirect("/profile");
});

app.post("/update/:id", isLoggedIn, async function (req, res) {
  const post = await postModel.findById(req.params.id);
  if (!post) return res.redirect("/profile");
  if (!post.user.equals(req.user.userid)) {
    return res.redirect("/profile");
  }
  post.content = req.body.content;
  await post.save();
  res.redirect("/profile");
});

app.get("/logout", (req, res) => {
  res.cookie("token", "");
  res.redirect("login");
});

function isLoggedIn(req, res, next) {
  const token = req.cookies.token;
  if (!token) {
    return res.redirect("/login");
  }
  try {
    const data = jwt.verify(token, JWT_SECRET);
    req.user = data;
    next();
  } catch (err) {
    return res.send("invalid or expired token");
  }
}

app.post(
  "/post",
  isLoggedIn,
  upload.single("media"),
  async function (req, res) {
    let { content } = req.body;
    let user = await userModel.findOne({
      email: req.user.email,
    });

    const postData = {
      user: user._id,
      content,
    };

    if (req.file) {
      postData.media = req.file.filename;
      const ext = req.file.mimetype || "";
      if (ext.startsWith("image/")) postData.mediaType = "image";
      else if (ext.startsWith("video/")) postData.mediaType = "video";
      else postData.mediaType = "image";
    }

    let post = await postModel.create(postData);
    user.posts.push(post._id);
    await user.save();
    res.redirect("/profile");
  }
);

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`Server listening on port ${PORT}`);
});
