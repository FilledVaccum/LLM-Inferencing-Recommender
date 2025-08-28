# Deployment Guide

This guide covers deploying the LLM GPU Recommender application to various platforms.

## Vercel Deployment (Recommended)

Vercel is the recommended deployment platform for this Next.js application.

### Prerequisites

- Vercel account (free tier available)
- Git repository (GitHub, GitLab, or Bitbucket)
- Node.js 18+ locally for testing

### Option 1: Automatic Deployment (Recommended)

1. **Connect Repository to Vercel**
   - Go to [vercel.com](https://vercel.com) and sign in
   - Click "New Project"
   - Import your Git repository
   - Vercel will automatically detect Next.js and configure build settings

2. **Configure Build Settings** (if needed)
   - Build Command: `npm run build`
   - Output Directory: `.next` (auto-detected)
   - Install Command: `npm install`
   - Development Command: `npm run dev`

3. **Deploy**
   - Click "Deploy"
   - Vercel will build and deploy your application
   - You'll get a production URL (e.g., `your-app.vercel.app`)

### Option 2: Manual Deployment via CLI

1. **Install Vercel CLI**
   ```bash
   npm install -g vercel
   ```

2. **Login to Vercel**
   ```bash
   vercel login
   ```

3. **Deploy from Project Directory**
   ```bash
   # For preview deployment
   vercel
   
   # For production deployment
   vercel --prod
   ```

### Environment Variables

This application doesn't require any environment variables for basic functionality. All features work with client-side code and public APIs.

Optional environment variables for advanced configurations:
- `NODE_ENV` - Automatically set by Vercel
- Custom API endpoints (if using proxied Hugging Face access)

### Domain Configuration

1. **Custom Domain** (Optional)
   - In Vercel dashboard, go to your project
   - Navigate to "Settings" → "Domains"
   - Add your custom domain
   - Configure DNS records as instructed

2. **SSL Certificate**
   - Automatically provided by Vercel
   - No additional configuration needed

## Alternative Deployment Options

### Netlify

1. **Connect Repository**
   - Sign in to Netlify
   - Click "New site from Git"
   - Connect your repository

2. **Build Settings**
   - Build command: `npm run build`
   - Publish directory: `.next`
   - Node version: 18 or higher

### AWS Amplify

1. **Connect Repository**
   - Sign in to AWS Amplify Console
   - Click "New app" → "Host web app"
   - Connect your repository

2. **Build Settings**
   ```yaml
   version: 1
   frontend:
     phases:
       preBuild:
         commands:
           - npm ci
       build:
         commands:
           - npm run build
     artifacts:
       baseDirectory: .next
       files:
         - '**/*'
     cache:
       paths:
         - node_modules/**/*
   ```

### Docker Deployment

1. **Create Dockerfile**
   ```dockerfile
   FROM node:18-alpine AS base
   
   # Install dependencies only when needed
   FROM base AS deps
   RUN apk add --no-cache libc6-compat
   WORKDIR /app
   
   COPY package.json package-lock.json ./
   RUN npm ci --only=production
   
   # Rebuild the source code only when needed
   FROM base AS builder
   WORKDIR /app
   COPY --from=deps /app/node_modules ./node_modules
   COPY . .
   
   RUN npm run build
   
   # Production image, copy all the files and run next
   FROM base AS runner
   WORKDIR /app
   
   ENV NODE_ENV production
   
   RUN addgroup --system --gid 1001 nodejs
   RUN adduser --system --uid 1001 nextjs
   
   COPY --from=builder /app/public ./public
   COPY --from=builder --chown=nextjs:nodejs /app/.next/standalone ./
   COPY --from=builder --chown=nextjs:nodejs /app/.next/static ./.next/static
   
   USER nextjs
   
   EXPOSE 3000
   
   ENV PORT 3000
   
   CMD ["node", "server.js"]
   ```

2. **Build and Run**
   ```bash
   docker build -t llm-gpu-recommender .
   docker run -p 3000:3000 llm-gpu-recommender
   ```

## Pre-Deployment Checklist

### Code Quality
- [ ] All TypeScript errors resolved
- [ ] ESLint passes without errors
- [ ] Production build completes successfully
- [ ] Critical functionality tested manually

### Performance
- [ ] Bundle size is reasonable (< 1MB for main bundle)
- [ ] Images are optimized
- [ ] API responses are cached appropriately
- [ ] Loading states are implemented

### Security
- [ ] No sensitive data in client-side code
- [ ] Security headers are configured
- [ ] HTTPS is enforced
- [ ] Input validation is implemented

### Accessibility
- [ ] Keyboard navigation works
- [ ] Screen reader compatibility tested
- [ ] Color contrast meets WCAG guidelines
- [ ] ARIA labels are properly implemented

## Testing Deployment

### Local Production Build
```bash
# Test production build locally
npm run build
npm run start

# Open http://localhost:3000 and test functionality
```

### Deployment Testing Script
```bash
# Run the deployment test script
./scripts/deploy-test.sh
```

### Manual Testing Checklist
- [ ] Home page loads correctly
- [ ] Model selection works (dropdown and autocomplete)
- [ ] Form validation functions properly
- [ ] GPU recommendations are generated
- [ ] Dark mode toggle works
- [ ] Mobile responsiveness is maintained
- [ ] API endpoints respond correctly

## Monitoring and Maintenance

### Performance Monitoring
- Use Vercel Analytics (built-in)
- Monitor Core Web Vitals
- Track API response times

### Error Monitoring
- Consider integrating Sentry for error tracking
- Monitor browser console for client-side errors
- Set up alerts for API failures

### Updates and Maintenance
- Regularly update dependencies
- Monitor Hugging Face API changes
- Update GPU database as new hardware becomes available
- Review and update security headers

## Troubleshooting

### Common Deployment Issues

**Build Failures**
- Check Node.js version (18+ required)
- Verify all dependencies are installed
- Review TypeScript errors
- Check for missing environment variables

**Runtime Errors**
- Check browser console for client-side errors
- Verify API endpoints are accessible
- Test with different browsers and devices
- Check network connectivity for external APIs

**Performance Issues**
- Analyze bundle size with `npm run build:analyze`
- Optimize images and assets
- Review API response caching
- Consider implementing service worker for offline functionality

### Getting Help
- Check Vercel documentation for platform-specific issues
- Review Next.js deployment guides
- Check browser developer tools for detailed error messages
- Test API endpoints directly using curl or Postman

## Rollback Strategy

### Vercel Rollback
1. Go to Vercel dashboard
2. Navigate to your project
3. Click on "Deployments"
4. Find a previous successful deployment
5. Click "Promote to Production"

### Git-based Rollback
1. Identify the last working commit
2. Create a new branch or revert changes
3. Push to trigger new deployment
4. Verify functionality

## Security Considerations

### Content Security Policy
Consider implementing CSP headers for additional security:
```javascript
// In next.config.ts headers()
{
  key: 'Content-Security-Policy',
  value: "default-src 'self'; script-src 'self' 'unsafe-eval'; style-src 'self' 'unsafe-inline'; img-src 'self' data: https:; connect-src 'self' https://huggingface.co;"
}
```

### Rate Limiting
The application includes built-in rate limiting for API calls to prevent abuse.

### Data Privacy
- No user data is stored server-side
- Form data is only persisted locally in browser storage
- No tracking or analytics by default

## Cost Optimization

### Vercel Free Tier Limits
- 100GB bandwidth per month
- 100 serverless function executions per day
- Automatic scaling

### Optimization Tips
- Enable caching for API responses
- Optimize images and assets
- Use CDN for static content
- Monitor usage in Vercel dashboard

This deployment guide should help you successfully deploy the LLM GPU Recommender to production.