# Releasing InkwellKit

Start from a clean checkout of the release branch. Replace `X.Y.Z` with the new version throughout.

1. Update `CHANGELOG.md` with the release date and changes. Copy that entry into `RELEASE_NOTES_X.Y.Z.md`.
2. Set `version` in `package.json` to `X.Y.Z`. Commit the release files and get the release commit onto GitHub.

   ```sh
   git add CHANGELOG.md package.json RELEASE_NOTES_X.Y.Z.md
   git commit -m "X.Y.Z"
   git push
   ```

3. From the clean release commit, publish to npm. The `prepublishOnly` script runs the typecheck, tests and build.

   ```sh
   pnpm publish
   ```

4. After publication succeeds, check that the two hashes match. Tag that same commit, push the tag and create the GitHub release.

   ```sh
   npm view inkwellkit@X.Y.Z gitHead
   git rev-parse HEAD
   ```

   ```sh
   git tag vX.Y.Z
   git push origin vX.Y.Z
   gh release create vX.Y.Z --notes-file RELEASE_NOTES_X.Y.Z.md
   ```
