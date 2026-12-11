#!/bin/bash
T=$(cat /home/sandbox/.vault/github-token-2ddc96/password)
curl -s -o /dev/null -w 'dispatch:%{http_code}\n' -X POST -H "Authorization: Bearer $T" -H 'Accept: application/vnd.github+json' 'https://api.github.com/repos/mohaamedhaany/Sekka/actions/workflows/update.yml/dispatches' -d '{"ref":"main","inputs":{"force":"true"}}'
date -u
