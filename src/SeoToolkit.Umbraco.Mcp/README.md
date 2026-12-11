# SeoToolkit MCP server

Let your AI assistant manage SEO on your Umbraco site. This [MCP](https://modelcontextprotocol.io) server gives
assistants such as Claude, Cursor and GitHub Copilot access to [SeoToolkit](https://github.com/patrickdemooij9/SeoToolkit.Umbraco):
redirects, robots.txt, meta fields per page, site audits and the 404 page.

Ask things like:

- *"Redirect /old-pricing to the Pricing page."*
- *"What's the meta description of the About page? Make it shorter than 155 characters."*
- *"Run a site audit for broken links and missing alt text, and tell me what to fix first."*
- *"Does our robots.txt block anything it shouldn't?"*
- *"Which redirects do we have for the old blog URLs?"*

The assistant finds the page by its name or URL, reads what is there, and makes the change in Umbraco.

## Requirements

- **Umbraco 18** with SeoToolkit installed.
- **Node.js** 22.23.4 or later, 24.22.1 or later, or 26.12.1 or later, on the computer that runs your AI client.
- **An AI client that runs local MCP servers**, such as Claude Code, Claude Desktop, Cursor or VS Code. Clients that
  only connect to a URL, such as claude.ai in the browser or ChatGPT, can't use it yet.

Nothing needs installing on the Umbraco site besides SeoToolkit: your AI client downloads and starts the server with `npx`.

## Getting started

### 1. Create an API user in Umbraco

The server signs in to Umbraco as an API user, and can do only what that user is allowed to do.

1. In the backoffice, go to **Users** and create an **API user**.
2. Add it to a user group that has:
   - the **SEO Toolkit** section;
   - the **Content** section, the **Read** permission under *Document permissions* and a content start node that
     includes your pages. The assistant needs these to find pages by name or URL. Without them, you have to give it
     each page's key yourself.
3. Add **client credentials** to the user. The client ID must start with `umbraco-back-office-`, for example
   `umbraco-back-office-seotoolkit`. Copy the secret straight away: Umbraco shows it only once.

### 2. Add the server to your AI client

Every client needs the same three settings:

| Setting | Value |
|---|---|
| `UMBRACO_BASE_URL` | Your site's URL, such as `https://www.example.com` |
| `UMBRACO_CLIENT_ID` | The API user's client ID |
| `UMBRACO_CLIENT_SECRET` | The API user's client secret |

Keep the secret out of files you commit. Each example below either stores it outside your repository or asks you for it.

<details open>
<summary><strong>Claude Code</strong></summary>

This adds the server for your user, in every project:

```bash
claude mcp add seotoolkit --scope user -e UMBRACO_BASE_URL=https://www.example.com -e UMBRACO_CLIENT_ID=umbraco-back-office-seotoolkit -e UMBRACO_CLIENT_SECRET=your-secret -- npx -y seotoolkit-umbraco-mcp
```

On Windows (not WSL), end the command with `-- cmd /c npx -y seotoolkit-umbraco-mcp` instead.

</details>

<details>
<summary><strong>Claude Desktop, Cursor and other clients with an <code>mcpServers</code> config</strong></summary>

Add this to the client's config file, such as `claude_desktop_config.json` or `~/.cursor/mcp.json`:

```json
{
  "mcpServers": {
    "seotoolkit": {
      "command": "npx",
      "args": ["-y", "seotoolkit-umbraco-mcp"],
      "env": {
        "UMBRACO_BASE_URL": "https://www.example.com",
        "UMBRACO_CLIENT_ID": "umbraco-back-office-seotoolkit",
        "UMBRACO_CLIENT_SECRET": "your-secret"
      }
    }
  }
}
```

</details>

<details>
<summary><strong>VS Code</strong></summary>

Add this to `.vscode/mcp.json`. VS Code asks for the secret when it starts the server, so you can commit this file:

```json
{
  "inputs": [
    {
      "type": "promptString",
      "id": "seotoolkit-secret",
      "description": "SeoToolkit MCP client secret",
      "password": true
    }
  ],
  "servers": {
    "seotoolkit": {
      "type": "stdio",
      "command": "npx",
      "args": ["-y", "seotoolkit-umbraco-mcp"],
      "env": {
        "UMBRACO_BASE_URL": "https://www.example.com",
        "UMBRACO_CLIENT_ID": "umbraco-back-office-seotoolkit",
        "UMBRACO_CLIENT_SECRET": "${input:seotoolkit-secret}"
      }
    }
  }
}
```

</details>

<details>
<summary><strong>A shared config in your site's repository (Claude Code)</strong></summary>

Commit a `.mcp.json` that reads the settings from each developer's own environment variables:

```json
{
  "mcpServers": {
    "seotoolkit": {
      "command": "npx",
      "args": ["-y", "seotoolkit-umbraco-mcp"],
      "env": {
        "UMBRACO_BASE_URL": "${SEOTOOLKIT_BASE_URL}",
        "UMBRACO_CLIENT_ID": "${SEOTOOLKIT_CLIENT_ID}",
        "UMBRACO_CLIENT_SECRET": "${SEOTOOLKIT_CLIENT_SECRET}"
      }
    }
  }
}
```

</details>

You can also pass the settings as arguments (`--umbraco-base-url`, `--umbraco-client-id`, `--umbraco-client-secret`),
or keep them in a file of your own and pass `--env C:\path\to\seotoolkit.env`.

### 3. Try it

Restart your AI client and ask *"Which SeoToolkit tools do you have?"*, or *"Find the home page and show me its meta
fields."*

## What the assistant can do

| Area | Tool | What it does |
|---|---|---|
| Pages | `find-page` | Finds pages by name or URL, with their URLs, document type and publish state |
| Redirects | `list-redirects` | Lists and searches redirects |
| | `get-redirect` | Reads one redirect |
| | `list-redirect-domains` | Lists the domains a redirect can be limited to |
| | `create-redirect` | Creates a 301 or 302 redirect to a URL or a page |
| | `delete-redirects` | Deletes redirects |
| Meta fields | `get-meta-fields` | Reads a page's meta fields: what the page renders, what was entered on the page, and the default |
| | `update-meta-fields` | Changes the fields you name on a page and leaves the others as they are |
| robots.txt | `get-robots-txt` | Reads robots.txt, for the whole site or one domain |
| | `update-robots-txt` | Replaces robots.txt. Invalid content is rejected with the errors, and nothing is saved |
| Site audits | `list-site-audit-checks` | Lists the checks an audit can run, such as broken links, missing titles and missing alt text |
| | `start-site-audit` | Starts an audit that crawls the site in the background |
| | `list-site-audits` | Lists audits and their status |
| | `get-site-audit` | Summarises an audit's findings, with the pages that have problems |
| 404 page | `get-not-found-page` | Reads which page is the 404 page |
| Umbraco | `get-server-info` | Reads the Umbraco version |

### Changes and safety

The tools that change something are `create-redirect`, `delete-redirects`, `update-meta-fields`,
`update-robots-txt` and `start-site-audit`. Most AI clients ask you before running a tool; read what the
assistant is about to send before you allow it. In particular:

- `update-robots-txt` replaces the whole file.
- `delete-redirects` can't be undone.
- `start-site-audit` sends real requests to your live site, with the delay between requests set in SeoToolkit.

On a production site, consider starting with `UMBRACO_READONLY=true`: the assistant can then look at everything but
change nothing.

### Limit what the assistant can do

Add any of these to the server's `env`:

| Setting | Effect |
|---|---|
| `UMBRACO_READONLY=true` | Hides every tool that changes something |
| `UMBRACO_TOOL_MODES=redirects,content-seo` | Only the tools for these areas: `redirects`, `content-seo` (meta fields, site audits and `find-page`), `site-settings` (robots.txt and the 404 page), or `seo` for all of them |
| `UMBRACO_INCLUDE_TOOLS=find-page,get-meta-fields` | Only these tools |
| `UMBRACO_EXCLUDE_TOOLS=delete-redirects` | Every tool but these |

## Troubleshooting

**The server doesn't start, or the client says the connection closed.** Check your Node.js version
(`node --version`). On Windows, start it through `cmd /c npx ...`, as in the Claude Code example.

**`invalid_client` when signing in.** The client ID or secret is wrong. The client ID must start with
`umbraco-back-office-`, and the secret is the one Umbraco showed when you added the credentials. If you lost it,
add new credentials.

**The assistant can't find pages, or `find-page` says the API user has no access to content.** Give the API user's
group the Content section, the Read permission under *Document permissions* and a content start node that includes
your pages.

**A warning that the Umbraco version doesn't match.** This version of the server is built for Umbraco 18. On another
version it warns you and blocks the first tool call, because the API it calls may be different there.

## Limitations

- It only runs on your own computer, signed in as one API user. Editors can't sign in as themselves, and web-based
  AI clients can't connect to it.
- It covers redirects, robots.txt, meta fields, site audits and the 404 page. Sitemap settings, the script manager,
  meta field settings per document type, editing or disabling redirects, and redirect import aren't available yet.

## Contributing

Bug reports and pull requests are welcome in the [SeoToolkit repository](https://github.com/patrickdemooij9/SeoToolkit.Umbraco/issues).
To build and test the server yourself, see [CONTRIBUTING.md](CONTRIBUTING.md).

## License

MIT
