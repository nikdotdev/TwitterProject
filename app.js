require("dotenv").config();

const cookieParser = require("cookie-parser");
const express = require("express");
const app = express();
const userModel = require("./models/user");
const postModel = require("./models/post");
const jwt = require("jsonwebtoken");
const bcrypt = require("bcrypt");
const upload = require("./config/multerconfig");
const path = require("path");
const { getHomeFeed } = require("./services/feed");
const passport = require("passport");
const GoogleStrategy = require("passport-google-oauth20").Strategy;
const JWT_SECRET = process.env.JWT_SECRET;
const GOOGLE_CALLBACK_URL =
  process.env.GOOGLE_CALLBACK_URL ||
  "http://localhost:3000/auth/google/callback";

if (!JWT_SECRET) {
  throw new Error("JWT_SECRET is missing from the environment");
}

app.set("view engine", "ejs");
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(express.static(path.join(__dirname, "public")));
app.use(cookieParser());
app.use(passport.initialize());

if (process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET) {
  passport.use(
    new GoogleStrategy(
      {
        clientID: process.env.GOOGLE_CLIENT_ID,
        clientSecret: process.env.GOOGLE_CLIENT_SECRET,
        callbackURL: GOOGLE_CALLBACK_URL,
      },
      async (accessToken, refreshToken, profile, done) => {
        try {
          const email = profile.emails?.[0]?.value?.trim().toLowerCase();
          if (!email) {
            return done(new Error("Google account has no verified email"));
          }

          let user = await userModel.findOne({ email });
          if (!user) {
            const baseUsername =
              (email.split("@")[0].replace(/[^a-zA-Z0-9_]/g, "") ||
                "googleuser").slice(0, 24);
            user = await userModel.create({
              email,
              username: `${baseUsername}${Date.now().toString().slice(-6)}`,
              name: profile.displayName || baseUsername,
            });
          }

          return done(null, user);
        } catch (error) {
          return done(error);
        }
      }
    )
  );
}

app.get("/", (req, res) => {
  res.render("index");
});

app.get("/auth/google", (req, res, next) => {
  if (!process.env.GOOGLE_CLIENT_ID || !process.env.GOOGLE_CLIENT_SECRET) {
    return res
      .status(500)
      .send("Google authentication is not configured on the server.");
  }
  passport.authenticate("google", {
    scope: ["profile", "email"],
    session: false,
  })(
    req,
    res,
    next
  );
});

app.get(
  "/auth/google/callback",
  passport.authenticate("google", {
    failureRedirect: "/login",
    session: false,
  }),
  (req, res) => {
    const token = jwt.sign(
      { email: req.user.email, userid: req.user._id },
      JWT_SECRET
    );
    res.cookie("token", token);
    res.redirect("/home");
  }
);

app.get("/profile/upload", isLoggedIn, async function (req, res) {
  const user = await userModel.findOne({ email: req.user.email });
  if (!user) return res.redirect("/login");
  res.render("profileupload", { user });
});

app.post(
  "/upload",
  isLoggedIn,
  upload.single("image"),
  async function (req, res) {
    const user = await userModel.findOne({
      email: req.user.email,
    });
    if (!user) return res.redirect("/login");

    const username = req.body.username.trim();
    const name = req.body.name.trim();
    const usernameTaken = await userModel.findOne({
      username,
      _id: { $ne: user._id },
    });
    if (usernameTaken) {
      return res.status(409).render("profileupload", {
        user,
        error: "That username is already taken.",
      });
    }

    user.username = username;
    user.name = name;
    if (req.file) user.profilepic = req.file.filename;
    await user.save();
    res.redirect("/profile");
  }
);

app.post("/register", async (req, res) => {
  let { username, name, email, password, age } = req.body;
  email = email.trim().toLowerCase();

  let user = await userModel.findOne({
    email,
  });
  if (user) {
    return res.status(409).render("index", {
      error: "An account already exists with this email!",
      errorLink: "/login",
    });
  }

  try {
    const hash = await bcrypt.hash(password, 10);
    let createdUser = await userModel.create({
      username,
      name,
      email,
      password: hash,
      age,
    });

    let token = jwt.sign({ email, userid: createdUser._id }, JWT_SECRET);
    res.cookie("token", token);
    res.redirect("/home");
  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).render("index", {
        error: "An account already exists with this email!",
        errorLink: "/login",
      });
    }
    res.status(500).send("Unable to create account.");
  }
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

  const feed = await getHomeFeed({
    userId: currentUser._id,
    followingIds: currentUser.following || [],
    page: req.query.page,
  });

  res.render("home", {
    user: currentUser,
    posts: feed.posts,
    page: feed.page,
    hasPreviousPage: feed.hasPreviousPage,
    hasNextPage: feed.hasNextPage,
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
  const displayName = u.name || u.username || "User";
  res.render("follow_list", {
    title: displayName + "'s Followers",
    users: u.followers,
  });
});

app.get("/users/:id/following", isLoggedIn, async function (req, res) {
  const u = await userModel.findById(req.params.id).populate("following");
  if (!u) return res.redirect("/users");
  const displayName = u.name || u.username || "User";
  res.render("follow_list", {
    title: displayName + "'s Following",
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
      res.status(200).redirect("/home");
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

app.post(
  "/update/:id",
  isLoggedIn,
  upload.array("media", 4),
  async function (req, res) {
    const post = await postModel.findById(req.params.id);
    if (!post) return res.redirect("/profile");
    if (!post.user.equals(req.user.userid)) {
      return res.redirect("/profile");
    }

    if (req.files && req.files.length) {
      const videoCount = req.files.filter((file) =>
        file.mimetype.startsWith("video/")
      ).length;
      if (videoCount > 1) {
        return res.status(400).send("You can upload only one video per post.");
      }
      post.media = req.files.map((file) => file.filename);
      post.mediaType = req.files.map((file) =>
        file.mimetype.startsWith("video/") ? "video" : "image"
      );
    }

    post.content = req.body.content;
    await post.save();
    res.redirect("/profile");
  }
);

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
  upload.array("media", 4),
  async function (req, res) {
    const content = (req.body.content || "").trim();
    if (!content && (!req.files || req.files.length === 0)) {
      return res.status(400).send("A post needs text or media.");
    }

    let user = await userModel.findOne({
      email: req.user.email,
    });

    const postData = {
      user: user._id,
      content,
    };

    if (req.files && req.files.length) {
      const videoCount = req.files.filter((file) =>
        file.mimetype.startsWith("video/")
      ).length;

      if (videoCount > 1) {
        return res.status(400).send("You can upload only one video per post.");
      }

      postData.media = req.files.map((file) => file.filename);
      postData.mediaType = req.files.map((file) =>
        file.mimetype.startsWith("video/") ? "video" : "image"
      );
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
