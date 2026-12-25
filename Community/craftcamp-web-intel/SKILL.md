---
name: craftcamp-web-intel
description: >-
  Connect to 10 hosted Apify Streamable HTTP MCP servers for structured web
  intelligence: Greenhouse/Lever/Ashby ATS jobs, B2B domain contact & tech
  enrichment, Shopify store catalogs, SEO & llms.txt audits, iOS/Android App
  Store metadata, News & RSS feeds, Polymarket & Kalshi prediction market odds,
  SEC EDGAR 10-K/8-K/Form 4 filings, Substack & podcast transcripts, and browser
  or IDE extension marketplace analytics.
compatibility: Created for Zo Computer
metadata:
  author: CraftCamp1
---

# CraftCamp Web Intelligence MCP Servers

Connect agents to 10 pure-HTTP Streamable HTTP MCP servers hosted on Apify
(`salmon_chaparral`) and registered in the Official MCP Registry
(`io.github.CraftCamp1/*`).

## Available Hosted Servers (10)

| Domain | Apify Actor | Store Page |
| --- | --- | --- |
| ATS Career Jobs | `salmon_chaparral/ats-career-jobs-mcp` | https://apify.com/salmon_chaparral/ats-career-jobs-mcp |
| Domain Contact & Tech Enricher | `salmon_chaparral/domain-contact-tech-enricher` | https://apify.com/salmon_chaparral/domain-contact-tech-enricher |
| Shopify Store Intel | `salmon_chaparral/shopify-store-intel` | https://apify.com/salmon_chaparral/shopify-store-intel |
| SEO & LLMs.txt Auditor | `salmon_chaparral/seo-llms-auditor` | https://apify.com/salmon_chaparral/seo-llms-auditor |
| Mobile App Store Intel | `salmon_chaparral/mobile-app-store-intel` | https://apify.com/salmon_chaparral/mobile-app-store-intel |
| News & RSS Article MCP | `salmon_chaparral/news-rss-article-mcp` | https://apify.com/salmon_chaparral/news-rss-article-mcp |
| Prediction Markets (Polymarket & Kalshi) | `salmon_chaparral/prediction-markets-mcp` | https://apify.com/salmon_chaparral/prediction-markets-mcp |
| SEC EDGAR Filings | `salmon_chaparral/sec-edgar-filings-mcp` | https://apify.com/salmon_chaparral/sec-edgar-filings-mcp |
| Substack & Podcast Intel | `salmon_chaparral/substack-podcast-intel` | https://apify.com/salmon_chaparral/substack-podcast-intel |
| Extension & Plugin Intel | `salmon_chaparral/extension-plugin-intel` | https://apify.com/salmon_chaparral/extension-plugin-intel |

## Connection Setup

Use the Streamable HTTP endpoint with `Authorization: Bearer $APIFY_TOKEN` (free
Apify accounts include $5/month in platform credits; $0 Actor start fee):

```text
https://mcp.apify.com/?tools=salmon_chaparral/ats-career-jobs-mcp,salmon_chaparral/domain-contact-tech-enricher,salmon_chaparral/shopify-store-intel,salmon_chaparral/seo-llms-auditor,salmon_chaparral/mobile-app-store-intel,salmon_chaparral/news-rss-article-mcp,salmon_chaparral/prediction-markets-mcp,salmon_chaparral/sec-edgar-filings-mcp,salmon_chaparral/substack-podcast-intel,salmon_chaparral/extension-plugin-intel
```

Or connect to a single server by passing only that Actor slug in `?tools=`.

## References

- Hub & zero-auth starters: https://craftcamp1.github.io/apify-mcp-servers/
- GitHub & stdio launcher: https://github.com/CraftCamp1/apify-mcp-servers
