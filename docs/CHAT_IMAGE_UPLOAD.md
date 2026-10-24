# Chat image uploads

Learner chat images are uploaded by the mobile Worker to ImgBB, then the returned image URLs are stored on the message in D1. The API key stays in a Worker secret and is never bundled with the mobile app.

## Configure local development

Create `apps/mobile-edge-api/.dev.vars` with:

```dotenv
IMGBB_API_KEY=your-imgbb-api-key
```

The file is ignored by Git. Restart `wrangler dev` after adding or changing the key.

## Configure the deployed Worker

From `apps/mobile-edge-api`, apply the schema migration, add the secret when Wrangler prompts for its value, then deploy:

```sh
pnpm exec wrangler d1 migrations apply interview-mobile-demo --remote
pnpm exec wrangler secret put IMGBB_API_KEY
pnpm exec wrangler deploy
```

Create or copy the API key from [ImgBB API](https://api.imgbb.com/). The documented ImgBB API uploads images to the account but does not offer a supported parameter for placing them in a specific album. Image uploads in chat are limited to 8 MiB each and four images per message.
