# Compliance Copilot Deployment Checklist

## Pre-Deploy

- [ ] All E2E tests passing
- [ ] All regression tests passing
- [ ] Performance benchmarks met
- [ ] Feature flag set to false in production
- [ ] Beta user list configured
- [ ] Database migration tested in staging
- [ ] Rollback plan documented
- [ ] Monitoring alerts configured
- [ ] Documentation published

## Deploy Steps

1. Run database migration for analytics table
2. Deploy code with `COPILOT_ENABLED=false`
3. Verify deployment successful (health checks)
4. Enable for 5 beta users
5. Monitor for 24 hours (analytics, errors)
6. Expand to 50 beta users
7. Monitor for 48 hours
8. Gradually increase beta user list (100, 500, 1000)
9. Enable for all users (`COPILOT_ENABLED=true`)

## Post-Deploy

- [ ] Monitor error rates (target: <1%)
- [ ] Check performance metrics (preview <2s, generate <3s)
- [ ] Gather user feedback via support channels
- [ ] Review analytics dashboard daily
- [ ] Fix critical bugs within 24 hours
- [ ] Plan V2 features based on usage data

## Rollback Plan

- Set `COPILOT_ENABLED=false` in environment
- Redeploy or restart services
- Verify copilot disabled (test with beta user)
- Communicate status to beta users
- Investigate issues before re-enabling
