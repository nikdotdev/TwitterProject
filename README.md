# SocialHub

SocialHub is a server-rendered social media application built with Node.js, Express, MongoDB, Mongoose, and EJS. Users can create accounts, sign in with email/password or Google, manage profiles, follow users, publish media posts, and browse a ranked following plus discovery feed.

## Features

### Authentication

- Email/password registration and login
- bcrypt password hashing
- JWT authentication stored in a cookie
- Protected routes through the `isLoggedIn` middleware
- Logout
- Google OAuth with Passport
- Existing Google accounts are matched by email
- New Google accounts are created automatically
- Successful registration and login redirect to `/home`

### Profiles and Social Graph

- View your own profile
- View other users' profiles
- Edit name, username, and profile picture
- Profile-picture preview before saving
- Unique email addresses
- Username conflict validation during profile updates
- Follow and unfollow users
- View followers and following lists
- Display follower and following counts

### Posts

- Create text-only posts
- Create media-only posts
- Create text and media posts
- Edit post text
- Replace post media while editing
- Delete owned posts
- Like and unlike posts
- Post timestamps

### Media Uploads

- Images and videos are supported
- Maximum 4 files per post
- Maximum 1 video per post
- Valid combinations include:
  - 4 images
  - 3 images and 1 video
  - Fewer files with or without 1 video
- Client-side previews before posting
- Individual media removal before submission
- Uploaded files are stored in `public/images/uploads/`

Comments are not currently implemented.

### Feed

The home feed combines:

- Posts from users the current user follows
- Discovery posts from users the current user does not follow

The feed works for users who follow nobody. Discovery posts are ranked using existing post data without machine learning or external recommendation services.

## Tech Stack

- Node.js
- Express.js
- MongoDB
- Mongoose
- EJS
- JWT
- Passport
- `passport-google-oauth20`
- bcrypt
- Multer
- Tailwind CSS via CDN

## Project Structure

```text
MiniPro/
├── app.js                    # Express server, routes, auth, and middleware
├── package.json
├── package-lock.json
├── README.md
├── .env                      # Local secrets; ignored by Git
├── .gitignore
├── config/
│   └── multerconfig.js       # Disk storage configuration for uploads
├── models/
│   ├── post.js               # Post schema
│   └── user.js               # User schema
├── services/
│   └── feed.js               # Following/discovery feed ranking
├── public/
│   └── images/uploads/       # Uploaded profile pictures and post media
└── views/
    ├── edit.ejs
    ├── follow_list.ejs
    ├── home.ejs
    ├── index.ejs             # Registration page
    ├── login.ejs
    ├── profile.ejs
    ├── profileupload.ejs     # Profile settings page
    └── users.ejs
```

## Requirements

- Node.js 20 or newer recommended
- MongoDB running locally or on a reachable server
- Google Cloud OAuth credentials if Google login is enabled

## Installation

```bash
git clone https://github.com/nikdotdev/TwitterProject.git
cd TwitterProject
npm install
```

Create a root `.env` file:

```env
JWT_SECRET=replace_with_a_long_random_secret
PORT=3000
GOOGLE_CLIENT_ID=your_google_client_id
GOOGLE_CLIENT_SECRET=your_google_client_secret
GOOGLE_CALLBACK_URL=http://localhost:3000/auth/google/callback
```

Start the application:

```bash
node app.js
```

If `nodemon` is installed in your environment, you can use:

```bash
nodemon app.js
```

Open:

```text
http://localhost:3000
```

## Google OAuth Setup

1. Open Google Cloud Console.
2. Create or select a project.
3. Configure the OAuth consent screen.
4. Create an OAuth Client ID for a Web application.
5. Add this authorized redirect URI for local development:

```text
http://localhost:3000/auth/google/callback
```

6. Copy the client ID and client secret into `.env`.
7. Restart the server.

The Google buttons use:

```text
GET /auth/google
GET /auth/google/callback
```

If Google credentials are not configured, the Google route returns a configuration error instead of attempting OAuth.

## Routes

### Authentication

| Method | Route | Purpose | Auth |
| --- | --- | --- | --- |
| GET | `/` | Registration page | No |
| POST | `/register` | Create an account | No |
| GET | `/login` | Login page | No |
| POST | `/login` | Email/password login | No |
| GET | `/auth/google` | Start Google OAuth | No |
| GET | `/auth/google/callback` | Complete Google OAuth | No |
| GET | `/logout` | Clear JWT cookie | No |

### Profiles and Users

| Method | Route | Purpose | Auth |
| --- | --- | --- | --- |
| GET | `/profile` | View current profile | Yes |
| GET | `/profile/upload` | Open profile settings | Yes |
| POST | `/upload` | Update name, username, and optional picture | Yes |
| GET | `/users` | List users | Yes |
| GET | `/users/:id` | View another profile | Yes |
| GET | `/follow/:id` | Toggle follow/unfollow | Yes |
| GET | `/users/:id/followers` | View followers | Yes |
| GET | `/users/:id/following` | View following | Yes |

### Posts

| Method | Route | Purpose | Auth |
| --- | --- | --- | --- |
| GET | `/home` | Ranked following/discovery feed | Yes |
| POST | `/post` | Create a post with optional media | Yes |
| GET | `/likes/:id` | Toggle a post like | Yes |
| GET | `/edit/:id` | Open post editor | Yes |
| POST | `/update/:id` | Update text or replace media | Yes |
| GET | `/delete/:id` | Delete an owned post | Yes |

## Data Models

### User

Defined in `models/user.js`:

| Field | Type | Purpose |
| --- | --- | --- |
| `username` | String | Account handle |
| `name` | String | Display name |
| `email` | String | Required, lowercase, trimmed, unique login identifier |
| `age` | Number | Optional registration detail |
| `password` | String | bcrypt hash for password accounts |
| `profilepic` | String | Uploaded filename or `default.png` |
| `posts` | ObjectId[] | References to the user's posts |
| `followers` | ObjectId[] | User IDs following this user |
| `following` | ObjectId[] | User IDs this user follows |

### Post

Defined in `models/post.js`:

| Field | Type | Purpose |
| --- | --- | --- |
| `user` | ObjectId | Post owner |
| `date` | Date | Creation timestamp |
| `content` | String | Optional post text |
| `media` | String[] | Uploaded filenames |
| `mediaType` | String[] | Parallel `image` or `video` values |
| `likes` | ObjectId[] | Users who liked the post |

Older single-media documents are rendered compatibly by the views.

## Feed Ranking

The feed implementation is in `services/feed.js`.

For each candidate post:

```text
engagementScore = likes * 2 + comments * 3
freshnessScore = 10 / (1 + ageHours / 24)
followingBonus = 25 for followed authors, otherwise 0

finalScore = engagementScore + freshnessScore + followingBonus
```

The current Post schema has no `comments` field, so comments contribute zero until a comment system is added.

Feed behavior:

1. Fetch recent posts from followed users.
2. Fetch recent posts from users who are not followed.
3. Exclude the current user's posts from discovery candidates.
4. Limit each candidate source to a bounded set.
5. Remove duplicate post IDs.
6. Calculate scores in Node.js.
7. Sort by score and timestamp.
8. Return 20 posts per page.

Pagination uses query parameters:

```text
/home?page=1
/home?page=2
```

This is simple page-based pagination over a bounded candidate set. It is suitable for the MVP but can be replaced with cursor pagination for a larger dataset.

## Authentication Flow

1. A user registers or logs in.
2. Password accounts use bcrypt verification.
3. The server signs a JWT containing the email and user ID.
4. The JWT is stored in the `token` cookie.
5. Protected routes call `isLoggedIn`.
6. The middleware verifies the JWT and assigns the decoded data to `req.user`.
7. Google OAuth follows the same final JWT-cookie flow after Google verifies the account.

## Upload Behavior

Multer stores files on disk using generated random filenames:

```text
public/images/uploads/<generated-filename>
```

Post upload forms use `multipart/form-data` and the field name `media`. Profile settings use the field name `image`.

The browser previews selected media using temporary object URLs. Files are only sent to the server when the form is submitted.

## Validation and Testing

Current validation checks include:

```bash
node --check app.js
node --check services/feed.js
node --check models/user.js
node --check models/post.js
```

Compile all EJS templates:

```bash
node -e "const fs=require('fs'),ejs=require('ejs'); for (const f of fs.readdirSync('views').filter(x=>x.endsWith('.ejs'))) ejs.compile(fs.readFileSync('views/'+f,'utf8')); console.log('All EJS templates compiled')"
```

The project does not currently contain an automated test suite. `npm test` is still the default placeholder command.

Manual scenarios to test:

- Register and confirm redirect to `/home`.
- Log in and confirm redirect to `/home`.
- Try registering an existing email.
- Sign in with Google when OAuth credentials are configured.
- Create text-only, image-only, video-only, and mixed-media posts.
- Try selecting more than 4 files or more than 1 video.
- Try submitting an empty post.
- Edit text and replace post media.
- Follow and unfollow users.
- Open followers and following lists.
- Use `/home?page=2` for feed pagination.
- Log in as a user following nobody and confirm discovery posts appear.

## Current MVP Limitations

- No comments system.
- No automated tests.
- No rate limiting.
- No CSRF protection.
- No upload size limits configured.
- Upload MIME validation is basic.
- Uploaded files are stored on local disk instead of object storage.
- Feed pagination is page-based, not cursor-based.
- Feed ranking is calculated in application memory for bounded candidates.
- No explicit feed indexes are defined beyond the unique email index.
- MongoDB connection configuration in `models/user.js` currently uses the local database URI directly.
- Production deployment configuration is not included.

## Security Notes

Do not commit `.env` or uploaded files. The repository `.gitignore` excludes both environment files and upload directories.

For production, configure JWT cookies with options such as `httpOnly`, `secure`, and `sameSite`, add upload limits and validation, use a managed object-storage service for media, and review dependency vulnerabilities with:

```bash
npm audit --omit=dev
```

## License

No license has been declared in `package.json`.

## Repository

```text
https://github.com/nikdotdev/TwitterProject
```
