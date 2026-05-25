# Postman Artifacts

Files:
- VideoEval_Local.postman_collection.json
- VideoEval_Local.postman_environment.json

Usage:
1. Import both files into Postman.
2. Select the `VideoEval Local` environment.
3. Keep Postman cookies enabled for the refresh/logout requests.
4. Run folders in order when they depend on variables created by earlier requests.

Notes:
- The collection stores bearer tokens and generated IDs in collection variables.
- `inviteToken` is manual because invitation tokens are not exposed by the API. Paste a real token into the environment before running the manual invitation requests.
- `forgot-password`, `reset-password`, and `google login` are intentionally expected to return HTTP 400 in the current backend implementation.
