const postModel = require("../models/post");

const PAGE_SIZE = 20;
const MAX_CANDIDATES = 500;

function getFreshnessScore(date) {
  const ageHours = Math.max(0, (Date.now() - new Date(date).getTime()) / 3600000);
  return 10 / (1 + ageHours / 24);
}

function getEngagementScore(post) {
  const likes = Array.isArray(post.likes) ? post.likes.length : 0;
  const comments = Array.isArray(post.comments) ? post.comments.length : 0;
  return likes * 2 + comments * 3;
}

function rankPost(post, followingIds) {
  const authorId = post.user?._id?.toString() || post.user?.toString();
  const isFollowing = followingIds.has(authorId);
  const score =
    getEngagementScore(post) +
    getFreshnessScore(post.date) +
    (isFollowing ? 25 : 0);

  return {
    ...post.toObject(),
    author: post.user,
    isDiscovery: !isFollowing,
    feedScore: score,
  };
}

async function getHomeFeed({ userId, followingIds = [], page = 1 }) {
  const currentPage = Math.max(1, Number.parseInt(page, 10) || 1);
  const followingSet = new Set(
    followingIds.map((id) => id.toString()).filter((id) => id !== userId.toString())
  );
  const excludedIds = [userId, ...followingSet];
  const candidateLimit = Math.min(
    MAX_CANDIDATES,
    Math.max(PAGE_SIZE * 5, (currentPage + 1) * PAGE_SIZE * 2)
  );

  const [followingPosts, discoveryPosts] = await Promise.all([
    followingSet.size
      ? postModel
          .find({ user: { $in: [...followingSet] } })
          .populate("user", "name username profilepic")
          .sort({ date: -1 })
          .limit(candidateLimit)
      : [],
    postModel
      .find({ user: { $nin: excludedIds } })
      .populate("user", "name username profilepic")
      .sort({ date: -1 })
      .limit(candidateLimit),
  ]);

  const uniquePosts = new Map();
  [...followingPosts, ...discoveryPosts].forEach((post) => {
    uniquePosts.set(post._id.toString(), post);
  });

  const rankedPosts = [...uniquePosts.values()]
    .map((post) => rankPost(post, followingSet))
    .sort((first, second) => {
      if (second.feedScore !== first.feedScore) {
        return second.feedScore - first.feedScore;
      }
      return new Date(second.date) - new Date(first.date);
    });

  const start = (currentPage - 1) * PAGE_SIZE;
  const posts = rankedPosts.slice(start, start + PAGE_SIZE);

  return {
    posts,
    page: currentPage,
    pageSize: PAGE_SIZE,
    hasPreviousPage: currentPage > 1,
    hasNextPage: rankedPosts.length > start + PAGE_SIZE,
  };
}

module.exports = { getHomeFeed, PAGE_SIZE };
