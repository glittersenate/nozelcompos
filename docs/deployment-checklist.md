# Compliance Copilot Deployment Checklist

## Pre-Deploy

- [ ] All E2E tests passing
- [ ] All regression tests passing
- [ ] Performance benchmarks met
- [ ] Feature flag `COPILOT_ENABLED` set to false in production for initial deploy
- [ ] Beta user list configured in `COPILOT_BETA_USERS`
- [ ] Database migration tested in staging
- [ ] Rollback plan documented
- [ ] Monitoring alerts configured
- [ ] Documentation published

## V2 Environment Variables

| Variable | Required | Default | Purpose |
|---|---|---|---|
| `OPENAI_API_KEY` | ✅ | — | GPT reasoning (Layer 3) |
| `CA_ONLY_MODE` | ✅ | `true` | Reject non-CA employees |
| `COPILOT_ENABLED` | ✅ | `false` | Enable copilot for users |
| `COPILOT_BETA_USERS` | ❌ | — | Comma-separated user IDs |
| `BOOK_DEMO_ENABLED` | ❌ | `true` | Show /book-demo page |

## Deploy Steps

1. Run database migration for analytics table
2. Deploy code with `COPILOT_ENABLED=false` and `CA_ONLY_MODE=true`
3. Verify deployment successful (health checks)
4. Verify `CA_ONLY_MODE=true` in production env
5. Enable for 5 beta users
6. Monitor for 24 hours (analytics, errors)
7. Expand to 50 beta users
8. Monitor for 48 hours
9. Gradually increase beta user list (100, 500, 1000)
10. Enable for all users (`COPILOT_ENABLED=true`)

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
