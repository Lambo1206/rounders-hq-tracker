const { pullAllAnalytics } = require('../../api/analytics');

// Scheduled in netlify.toml: every Monday at 16:00 UTC (8:00 AM PT)
exports.handler = async function () {
  try {
    const payload = await pullAllAnalytics();
    console.log('Weekly Rounders analytics pull completed:', JSON.stringify({
      date: payload.date,
      youtubeSubs: payload.youtube?.subscribers,
      tiktokFollowers: payload.tiktok?.followers,
      substackPosts: payload.substack?.recentPostsCount
    }));
    return { statusCode: 200 };
  } catch (err) {
    console.error('Weekly analytics pull failed:', err);
    return { statusCode: 500 };
  }
};
