const express = require('express');
const axios = require('axios');
const OpenAI = require('openai');
const cron = require('node-cron');

const app = express();
app.use(express.json());

// Environment variables
const ALPHA_VANTAGE_API_KEY = process.env.ALPHA_VANTAGE_API_KEY;
const OPENAI_API_KEY = process.env.OPENAI_API_KEY;
const SUPABASE_URL = process.env.SUPABASE_URL;
const SUPABASE_ANON_KEY = process.env.SUPABASE_ANON_KEY;

const openai = new OpenAI({
  apiKey: OPENAI_API_KEY,
});

// Company symbols to track
const COMPANY_SYMBOLS = [
  'AAPL', 'MSFT', 'NVDA', 'JPM', 'V', 'JNJ', 'WMT', 
  'PG', 'KO', 'PFE', 'XOM', 'CAT', 'PLTR', 'NFLX', 'DIS'
];

// Age groups for summarization
const AGE_GROUPS = ['young_kids', 'teens', 'young_adults'];

// Schedule news processing every 4 hours
cron.schedule('0 */4 * * *', async () => {
  console.log('🕐 Starting scheduled news processing...');
  await processAllCompanyNews();
});

// Manual trigger endpoint
app.post('/process-news', async (req, res) => {
  try {
    console.log('🚀 Manual news processing triggered');
    await processAllCompanyNews();
    res.json({ success: true, message: 'News processing completed' });
  } catch (error) {
    console.error('❌ Manual processing error:', error);
    res.status(500).json({ error: error.message });
  }
});

// Health check endpoint
app.get('/health', (req, res) => {
  res.json({ status: 'healthy', timestamp: new Date().toISOString() });
});

async function processAllCompanyNews() {
  for (const symbol of COMPANY_SYMBOLS) {
    try {
      console.log(`📰 Processing news for ${symbol}...`);
      await processCompanyNews(symbol);
      // Add delay to respect API rate limits
      await new Promise(resolve => setTimeout(resolve, 2000));
    } catch (error) {
      console.error(`❌ Error processing ${symbol}:`, error);
    }
  }
}

async function processCompanyNews(symbol) {
  try {
    // 1. Fetch news from Alpha Vantage
    const newsArticles = await fetchNewsFromAlphaVantage(symbol);
    
    if (!newsArticles || newsArticles.length === 0) {
      console.log(`📭 No news found for ${symbol}`);
      return;
    }

    // 2. Store articles in Supabase
    for (const article of newsArticles) {
      const articleId = await storeArticleInSupabase(article, symbol);
      
      if (articleId) {
        // 3. Generate age-appropriate summaries
        for (const ageGroup of AGE_GROUPS) {
          await generateAndStoreSummary(article, articleId, ageGroup);
        }
      }
    }

    console.log(`✅ Successfully processed ${newsArticles.length} articles for ${symbol}`);
  } catch (error) {
    console.error(`❌ Error processing news for ${symbol}:`, error);
    throw error;
  }
}

async function fetchNewsFromAlphaVantage(symbol) {
  try {
    const response = await axios.get(
      `https://www.alphavantage.co/query?function=NEWS_SENTIMENT&tickers=${symbol}&apikey=${ALPHA_VANTAGE_API_KEY}&limit=3`
    );

    if (response.data.feed && response.data.feed.length > 0) {
      return response.data.feed.map(article => ({
        title: article.title,
        summary: article.summary,
        url: article.url,
        publishedAt: article.time_published,
        source: article.source,
        sentiment: article.overall_sentiment_label,
        uuid: generateUUID()
      }));
    }
    
    return [];
  } catch (error) {
    console.error(`❌ Alpha Vantage API error for ${symbol}:`, error.message);
    return [];
  }
}

async function storeArticleInSupabase(article, symbol) {
  try {
    const response = await axios.post(
      `${SUPABASE_URL}/rest/v1/articles`,
      {
        id: article.uuid,
        symbol: symbol,
        title: article.title,
        summary: article.summary,
        url: article.url,
        published_at: article.publishedAt,
        source: article.source,
        sentiment: article.sentiment,
        created_at: new Date().toISOString()
      },
      {
        headers: {
          'apikey': SUPABASE_ANON_KEY,
          'Authorization': `Bearer ${SUPABASE_ANON_KEY}`,
          'Content-Type': 'application/json',
          'Prefer': 'resolution=merge-duplicates'
        }
      }
    );

    return article.uuid;
  } catch (error) {
    console.error(`❌ Supabase article storage error:`, error.message);
    return null;
  }
}

async function generateAndStoreSummary(article, articleId, ageGroup) {
  try {
    // Create age-appropriate prompt
    const prompt = createAgeAppropriatePrompt(article, ageGroup);
    
    const completion = await openai.chat.completions.create({
      model: 'gpt-4o-mini',
      messages: [
        {
          role: 'system',
          content: `You are a financial educator creating age-appropriate summaries of business news. 
          Create summaries that are educational, engaging, and appropriate for the specified age group.`
        },
        {
          role: 'user',
          content: prompt
        }
      ],
      max_tokens: 300,
      temperature: 0.7
    });

    const summary = completion.choices[0].message.content;
    
    // Extract key points (simple bullet points)
    const keyPoints = extractKeyPoints(summary);
    
    // Store summary in Supabase
    await axios.post(
      `${SUPABASE_URL}/rest/v1/summaries`,
      {
        article_id: articleId,
        age_group: ageGroup,
        summary: summary,
        key_points: keyPoints,
        sentiment: article.sentiment || 'neutral',
        complexity_level: getComplexityLevel(ageGroup),
        created_at: new Date().toISOString()
      },
      {
        headers: {
          'apikey': SUPABASE_ANON_KEY,
          'Authorization': `Bearer ${SUPABASE_ANON_KEY}`,
          'Content-Type': 'application/json',
          'Prefer': 'resolution=merge-duplicates'
        }
      }
    );

    console.log(`✅ Generated summary for ${articleId} (${ageGroup})`);
  } catch (error) {
    console.error(`❌ Summary generation error for ${articleId} (${ageGroup}):`, error.message);
  }
}

function createAgeAppropriatePrompt(article, ageGroup) {
  const ageGuidelines = {
    young_kids: 'Use simple words and fun explanations. Focus on what the company does and why people like their products. Keep it under 100 words and very easy to understand.',
    teens: 'Explain business concepts clearly with relatable examples. Help them understand how companies grow and change. Use engaging language that builds interest in business. Keep it under 150 words.',
    young_adults: 'Use proper financial language while explaining complex concepts. Discuss investment implications, market analysis, and strategic considerations. Keep it under 200 words.'
  };

  return `Please summarize this business news article for ${ageGroup.replace('_', ' ')}:

Title: ${article.title}
Summary: ${article.summary}

Guidelines: ${ageGuidelines[ageGroup]}

Create a summary that explains:
1. What happened and why it matters
2. How it might affect the company's business
3. What young investors should understand

Make it educational and age-appropriate while explaining the business impact.`;
}

function extractKeyPoints(summary) {
  // Simple extraction of key points from summary
  const sentences = summary.split('. ').filter(s => s.length > 10);
  return sentences.slice(0, 3).map(s => s.trim());
}

function getComplexityLevel(ageGroup) {
  const levels = {
    young_kids: 1,
    teens: 2,
    young_adults: 3
  };
  return levels[ageGroup] || 2;
}

function generateUUID() {
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function(c) {
    const r = Math.random() * 16 | 0;
    const v = c == 'x' ? r : (r & 0x3 | 0x8);
    return v.toString(16);
  });
}

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`🚀 News processor running on port ${PORT}`);
  console.log('📅 Scheduled to run every 4 hours');
}); 