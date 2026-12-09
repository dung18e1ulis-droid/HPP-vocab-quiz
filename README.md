# Từ vựng kỹ thuật · Technical vocabulary quiz

A small web app for practising English ⇄ Vietnamese technical vocabulary (construction, hydropower, geology, contracts).

- **3 options, 1 correct**: choose the Vietnamese meaning of an English term (EN → VI), the English term for a Vietnamese word (VI → EN), or mix both.
- **IPA** shown for every English word, with a speaker button to hear it (uses your browser's voice).
- **Context**: each word comes with an English and a Vietnamese example sentence, with the word highlighted.
- **Progress**: missed words come back more often; at the end of a round you can practise just the ones you missed.
- **Import new words** from Word (.docx table), Excel/Google Sheets (paste or .csv), or JSON.

583 built-in terms come from *Technical_Dictionary_EN_IPA_VN_Final.docx*.

## Use it

Open the GitHub Pages link of this repo, or download the repo and double-click `index.html`. No installation, no server.

Keyboard: `1` `2` `3` to answer, `Enter` for the next question.

## Import new words

Click **Import words**, then choose a file or paste rows. Columns, in this order:

| English | IPA | Vietnamese | English example | Vietnamese example |
|---|---|---|---|---|
| Penstock | /ˈpɛnstɒk/ | Đường ống áp lực | The {penstock} carries water to the turbines. | {Đường ống áp lực} dẫn nước đến tua bin. |

- Only English and Vietnamese are required. A header row is optional.
- Put the word inside `{curly braces}` in an example to highlight it. Without braces the app finds it automatically.
- If a word already exists it is updated; identical rows are ignored.
- Supported: `.docx` (the first table(s) in the document), `.csv`, `.tsv`, `.txt`, `.json`, or rows pasted from Word, Excel or Google Sheets.
- `sample-import.csv` is a ready-made example.

Imported words are saved **in your browser** (localStorage), so they stay on that device.

### Make imported words permanent (for every device)

1. In the app, open **Word list → Export words.js for GitHub**.
2. In this repo on GitHub, open `words.js` → **Edit** (or **Add file → Upload files**) and replace it with the exported file.
3. Commit. GitHub Pages updates within a minute or two.

You can also edit `words.js` directly: one word per line, fields `en`, `ipa`, `vi`, `exEn`, `exVi`.

## Publish with GitHub Pages

Repo **Settings → Pages → Build and deployment → Source: Deploy from a branch → Branch: `main` / `(root)` → Save**. The site appears at `https://<your-user>.github.io/<repo-name>/`.

## Files

- `index.html`: page layout
- `style.css`: styles
- `app.js`: quiz, import and export logic (plain JavaScript, no dependencies)
- `words.js`: the built-in word list
- `sample-import.csv`: example file for importing
