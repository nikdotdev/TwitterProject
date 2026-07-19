# MiniPro

MiniPro is a lightweight social-media-style web application built with Node.js, Express, MongoDB, and EJS. It allows users to register and log in, create profiles, upload profile pictures, publish posts with images or videos, follow other users, and browse a personalized feed. The project is a practical example of full-stack web development with authentication, file uploads, and relationship-based data modeling.

## Table of Contents

- [Features](#features)
- [Tech Stack](#tech-stack)
- [Project Architecture](#project-architecture)
- [How It Works](#how-it-works)
- [Installation](#installation)
- [Environment Variables](#environment-variables)
- [API Documentation](#api-documentation)
- [Database](#database)
- [Authentication](#authentication)
- [Screenshots](#screenshots)
- [Folder Structure](#folder-structure)
- [Configuration](#configuration)
- [Performance Features](#performance-features)
- [Security Features](#security-features)
- [Future Improvements](#future-improvements)
- [Contributing](#contributing)
- [License](#license)
- [Author](#author)
- [Acknowledgements](#acknowledgements)

## Features

### User Experience

- ✅ User registration and login
- ✅ Cookie-based authentication with JWT
- ✅ Logout flow
- ✅ Profile page with follower and following counts
- ✅ Browse all users and search by name or username

### Social Interaction

- ✅ Follow and unfollow other users
- ✅ View followers and following lists
- ✅ Like posts
- ✅ View a home feed based on followed users

### Content Creation

- ✅ Create posts with text content
- ✅ Upload profile pictures
- ✅ Upload media attachments for posts (images/videos)
- ✅ Edit and delete owned posts

### Profile & Media

- ✅ Profile pictures stored in the public uploads directory
- ✅ Server-rendered pages using EJS templates
- ✅ Responsive UI with Tailwind CSS

## Tech Stack

### Frontend

- EJS templating
- HTML, CSS, JavaScript
- Tailwind CSS via CDN

### Backend

- Node.js
- Express.js

### Database

- MongoDB
- Mongoose ODM

### Authentication

- JSON Web Tokens (JWT)
- Cookie-based session handling
- bcrypt password hashing

### State Management

- No dedicated frontend state library is used
- Server-rendered state is managed via Express routes and cookies

### Styling

- Tailwind CSS

### APIs

- REST-style routes handled directly in the Express application

### Libraries

- multer for file uploads
- cookie-parser for parsing cookies
- dotenv for environment variables
- bcrypt for password hashing
- jsonwebtoken for signed tokens

### Deployment

- No deployment configuration is currently included
- Update this section manually for production hosting

### Dev Tools

- npm
- Node.js

## Project Architecture

This project follows a simple server-rendered MVC-style structure:

```text
app.js                 # Main Express server entry point
config/                # Upload configuration
models/                # Mongoose schemas and models
public/                # Static assets and uploaded media
views/                 # EJS templates rendered by the server
```

### Main Components

- app.js: Defines the routes, middleware, authentication checks, and server startup
- models/user.js: User schema with profile, posts, followers, and following references
- models/post.js: Post schema with content, media, likes, and user references
- config/multerconfig.js: Handles file upload storage and file naming
- views/: Contains the UI templates for login, registration, profiles, home feed, user lists, and post editing
- public/: Stores static assets and uploaded images/videos

## How It Works

The application flows like this:

```mermaid
flowchart TD
    A[User visits the app] --> B[Register or Login]
    B --> C[JWT token stored in cookie]
    C --> D[Protected routes load profile/feed]
    D --> E[Create post or upload media]
    E --> F[Data saved to MongoDB]
    F --> G[Feed and profile pages render updated content]
```

### Workflow Summary

1. A user registers or logs in.
2. The server validates credentials and creates a JWT.
3. The token is saved in a cookie and used for subsequent protected requests.
4. The user can create posts, upload media, and follow other users.
5. The app reads and writes data from MongoDB through Mongoose models.
6. The rendered EJS pages show the updated profile, user lists, and feed.

## Installation

Clone the repository and install dependencies:

```bash
git clone <repository-url>
cd MiniPro
npm install
```

Create a local environment file:

```bash
copy .env .env.local
```

If you are using the existing project environment, update the values in the root .env file.

Make sure MongoDB is running locally on the configured URI.

Start the application:

```bash
node app.js
```

Then open your browser at:

```text
http://localhost:3000
```

### Production Notes

- No production build step is currently defined in package.json
- Deploy with a Node.js runtime and ensure MongoDB is reachable
- Update this section manually for your preferred hosting platform

## Environment Variables

| Variable   | Description                        | Required |
| ---------- | ---------------------------------- | -------- |
| JWT_SECRET | Secret used for signing JWT tokens | Yes      |
| MONGO_URI  | MongoDB connection string          | Yes      |
| PORT       | Port for the Express server        | No       |

> Note: The current code uses a hardcoded JWT secret in app.js. For production, it is recommended to switch to process.env.JWT_SECRET.

## API Documentation

### Auth Routes

| Method | Endpoint  | Description                            | Authentication |
| ------ | --------- | -------------------------------------- | -------------- |
| GET    | /         | Landing page                           | No             |
| GET    | /login    | Login page                             | No             |
| POST   | /login    | Authenticate user and issue JWT cookie | No             |
| POST   | /register | Create a new user account              | No             |
| GET    | /logout   | Clear auth cookie                      | No             |

### User and Profile Routes

| Method | Endpoint             | Description                        | Authentication |
| ------ | -------------------- | ---------------------------------- | -------------- |
| GET    | /profile             | View the current user profile      | Yes            |
| GET    | /profile/upload      | Render profile picture upload page | Yes            |
| POST   | /upload              | Upload and save a profile picture  | Yes            |
| GET    | /users               | List all users                     | Yes            |
| GET    | /users/:id           | View another user's profile        | Yes            |
| GET    | /users/:id/followers | Show followers                     | Yes            |
| GET    | /users/:id/following | Show following list                | Yes            |
| GET    | /follow/:id          | Toggle follow state                | Yes            |

### Post Routes

| Method | Endpoint    | Description                           | Authentication |
| ------ | ----------- | ------------------------------------- | -------------- |
| POST   | /post       | Create a new post with optional media | Yes            |
| GET    | /likes/:id  | Toggle like on a post                 | Yes            |
| GET    | /edit/:id   | Show edit form for a post             | Yes            |
| POST   | /update/:id | Update post content                   | Yes            |
| GET    | /delete/:id | Delete a post                         | Yes            |

### Example Requests

#### Register a user

```http
POST /register
Content-Type: application/x-www-form-urlencoded

username=jane
name=Jane Doe
email=jane@example.com
password=secret123
age=24
```

#### Create a post

```http
POST /post
Content-Type: multipart/form-data

content=Hello from MiniPro
media=<file>
```

## Database

The application uses MongoDB with Mongoose models.

### Collections / Models

| Model | Purpose                                                               |
| ----- | --------------------------------------------------------------------- |
| User  | Stores account info, profile picture, posts, followers, and following |
| Post  | Stores post content, optional media, likes, and author                |

### Relationships

- Each User has many posts
- Each User can follow many other Users
- Each User can be followed by many other Users
- Each Post belongs to one User
- Each Post can have many likes from Users

### Schema Overview

#### User

| Field      | Type       | Notes                     |
| ---------- | ---------- | ------------------------- |
| username   | String     | Unique-ish account handle |
| name       | String     | Display name              |
| email      | String     | Login identifier          |
| age        | Number     | Optional profile detail   |
| password   | String     | Hashed with bcrypt        |
| profilepic | String     | Default avatar path       |
| posts      | ObjectId[] | References posts          |
| followers  | ObjectId[] | References users          |
| following  | ObjectId[] | References users          |

#### Post

| Field     | Type       | Notes                    |
| --------- | ---------- | ------------------------ |
| user      | ObjectId   | Author of the post       |
| date      | Date       | Creation timestamp       |
| content   | String     | Main post text           |
| media     | String     | Uploaded file name       |
| mediaType | String     | image or video           |
| likes     | ObjectId[] | Users who liked the post |

## Authentication

Authentication is implemented with JWTs stored as cookies.

### Flow

1. The user submits login or registration credentials.
2. The server hashes the password using bcrypt.
3. A JWT is created and stored in a cookie named token.
4. Protected routes call an isLoggedIn middleware.
5. If the token is missing or invalid, the user is redirected or shown an error.

### Notes

- No role-based access control is implemented
- No OAuth providers are currently integrated
- Session state is lightweight and cookie-based

## Screenshots

Screenshots are not included in the repository yet. Placeholders are below:

![Home](screenshots/home.png)

![Profile](screenshots/profile.png)

![Users](screenshots/users.png)

## Folder Structure

```text
MiniPro/
├── app.js
├── package.json
├── package-lock.json
├── .env
├── config/
│   └── multerconfig.js
├── models/
│   ├── post.js
│   └── user.js
├── public/
│   ├── images/
│   │   └── uploads/
│   └── javascripts/
│   └── stylesheet/
├── views/
│   ├── edit.ejs
│   ├── follow_list.ejs
│   ├── home.ejs
│   ├── index.ejs
│   ├── login.ejs
│   ├── profile.ejs
│   ├── profileupload.ejs
│   ├── users.ejs
```

### Important Folders

- config/: Upload handling and storage setup
- models/: Data design for users and posts
- public/: Static assets and uploaded media
- views/: Server-rendered templates for the app UI

## Configuration

### Environment

- Uses dotenv for environment variables
- A local .env file is expected at the project root

### File Uploads

- multer stores uploaded files in public/images/uploads
- File names are generated with crypto for uniqueness

### Build / Runtime

- No build toolchain such as Vite, Next.js, or Webpack is configured
- The app runs directly with Node.js and Express

### Docker

- No Dockerfile or docker-compose.yml is present
- Update this section manually if container deployment is added

## Performance Features

The current implementation is intentionally lightweight:

- ✅ Static assets are served directly from public/
- ✅ Server-rendered pages reduce client-side rendering overhead
- ✅ Uploaded media is stored on disk rather than in a database blob

No advanced caching, Redis, pagination, or lazy-loading system is currently implemented.

## Security Features

The project includes some basic security-oriented behavior:

- ✅ Password hashing using bcrypt
- ✅ JWT-based authentication with cookie storage
- ✅ Protected routes checked by middleware
- ✅ Uploaded files are stored server-side in a controlled directory

The following are not currently implemented:

- ❌ Rate limiting
- ❌ CSRF protection
- ❌ Helmet security headers
- ❌ Input validation beyond basic route handling

## Future Improvements

Potential enhancements for this project include:

- Add a proper start script to package.json
- Move JWT secret usage to environment variables throughout the app
- Add validation and error handling for form submissions
- Introduce pagination for posts and user lists
- Add comments, direct messaging, or notifications
- Add automated tests
- Improve security with CSRF protection and rate limiting
- Add Docker support for easier local deployment

## Contributing

Contributions are welcome.

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Test locally
5. Open a pull request with a clear summary

## License

MIT (placeholder). Update this section manually if you want to use a different license.

## Author

Built with care by the MiniPro contributors.

- GitHub: Update this section manually
- LinkedIn: Update this section manually
- Portfolio: Update this section manually

## Acknowledgements

- Express.js
- MongoDB
- Mongoose
- EJS
- Tailwind CSS
- multer
- bcrypt
- jsonwebtoken
