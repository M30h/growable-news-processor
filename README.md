# Growable News Processor

A reliable Node.js service that fetches financial news from Alpha Vantage API, processes it through OpenAI for age-appropriate summaries, and stores results in Supabase.

## Features

- ✅ **Scheduled Processing**: Runs every 4 hours automatically
- ✅ **Manual Trigger**: HTTP endpoint for on-demand processing
- ✅ **Age-Appropriate Summaries**: Creates summaries for young_kids, teens, and young_adults
- ✅ **Error Handling**: Robust error handling and logging
- ✅ **Rate Limiting**: Respects API rate limits
- ✅ **Health Checks**: Built-in health monitoring

## Quick Setup with Railway

### 1. Deploy to Railway

1. **Fork this repository** or create a new repo with these files
2. **Connect to Railway**:
   - Go to [railway.app](https://railway.app)
   - Click "New Project" → "Deploy from GitHub repo"
   - Select your repository
   - Railway will automatically detect it's a Node.js app

### 2. Set Environment Variables

In Railway dashboard, add these environment variables:

```
ALPHA_VANTAGE_API_KEY=your_alpha_vantage_api_key
OPENAI_API_KEY=your_openai_api_key
SUPABASE_URL=https://your-project.supabase.co
SUPABASE_ANON_KEY=your_supabase_anon_key
```

### 3. Deploy

Railway will automatically:
- Install dependencies
- Start the service
- Keep it running 24/7

## Alternative Platforms

### Render (Alternative to Railway)

1. **Connect GitHub repo** to Render
2. **Set build command**: `npm install`
3. **Set start command**: `npm start`
4. **Add environment variables** (same as above)
5. **Deploy**

### Vercel (Serverless Option)

1. **Install Vercel CLI**: `npm i -g vercel`
2. **Deploy**: `vercel --prod`
3. **Set environment variables** in Vercel dashboard
4. **Use Vercel Cron Jobs** for scheduling

### GitHub Actions (Free Option)

Create `.github/workflows/news-processor.yml`:

```yaml
name: News Processor
on:
  schedule:
    - cron: '0 */4 * * *'  # Every 4 hours
  workflow_dispatch:  # Manual trigger

jobs:
  process-news:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v3
      - uses: actions/setup-node@v3
        with:
          node-version: '18'
      - run: npm install
      - run: npm start
        env:
          ALPHA_VANTAGE_API_KEY: ${{ secrets.ALPHA_VANTAGE_API_KEY }}
          OPENAI_API_KEY: ${{ secrets.OPENAI_API_KEY }}
          SUPABASE_URL: ${{ secrets.SUPABASE_URL }}
          SUPABASE_ANON_KEY: ${{ secrets.SUPABASE_ANON_KEY }}
```

## API Endpoints

### Health Check
```
GET /health
```
Returns service status and timestamp.

### Manual Processing
```
POST /process-news
```
Triggers immediate news processing for all companies.

## Configuration

### Company Symbols
Edit `COMPANY_SYMBOLS` array in `news-processor.js` to track different companies.

### Age Groups
Edit `AGE_GROUPS` array to add/remove age groups for summarization.

### Schedule
Change the cron schedule in `news-processor.js`:
- `'0 */4 * * *'` = Every 4 hours
- `'0 */6 * * *'` = Every 6 hours
- `'0 0 * * *'` = Daily at midnight

## Monitoring

### Railway Dashboard
- View logs in real-time
- Monitor resource usage
- Set up alerts

### Health Checks
The service responds to health checks and logs all activities.

## Troubleshooting

### Common Issues

1. **API Rate Limits**: Service includes delays between requests
2. **Missing Environment Variables**: Check Railway dashboard
3. **Supabase Connection**: Verify URL and API key
4. **OpenAI Quota**: Monitor usage in OpenAI dashboard

### Logs
All activities are logged with emojis for easy scanning:
- 🕐 Scheduled processing
- 📰 Processing specific company
- ✅ Success messages
- ❌ Error messages

## Cost Comparison

| Platform | Free Tier | Paid Tier | Best For |
|----------|-----------|-----------|----------|
| Railway | 500 hours/month | $5/month | Simple deployment |
| Render | 750 hours/month | $7/month | Good reliability |
| Vercel | 100GB-hours/month | $20/month | Serverless |
| GitHub Actions | 2000 minutes/month | $4/month | Free option |

## Migration from Replit

1. **Export your environment variables** from Replit
2. **Deploy to Railway** using this code
3. **Test the endpoints** to ensure it's working
4. **Monitor for 24-48 hours** to ensure stability
5. **Update your app** to use the new service

The new service is much more reliable and won't crash like Replit! 