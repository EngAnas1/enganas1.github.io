# Private profile

The page content is encrypted (AES-GCM). The key is not in this repository.

`source.bin` is the encrypted build source: 12-byte nonce, then ciphertext, with the file name as associated data. Decrypted, it is a `.tar.gz`; put the key in a file named `KEY` beside `build.py` and run `python3 build.py`.
