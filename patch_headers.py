import os
import re

src_dir = r"f:\minin_ai_system - Copy\frontend\src"
modified_count = 0

for root, _, files in os.walk(src_dir):
    for file in files:
        if file.endswith('.ts') or file.endswith('.tsx'):
            path = os.path.join(root, file)
            with open(path, 'r', encoding='utf-8') as f:
                content = f.read()
            
            if 'fetch(' in content:
                # 1. Replace existing headers objects
                new_content = re.sub(
                    r'headers:\s*\{',
                    r'headers: { "ngrok-skip-browser-warning": "69420",',
                    content
                )
                
                # 2. For GET requests without a headers block (like fetch(URL)), 
                # we don't have a reliable regex that won't break things. 
                # Let's see if we can do a fallback for simple fetch(`${...}`)
                # Actually, most of their fetches are probably patched. Let's just do the headers block first.
                
                # 3. What if it's `fetch(url)` or `fetch(url, {` ?
                # We can replace `fetch(` to inject the header if missing, but it is complicated.
                # Let's fix the base ones first.
                
                if new_content != content:
                    with open(path, 'w', encoding='utf-8') as f:
                        f.write(new_content)
                    modified_count += 1
                    print(f"Modified: {path}")
                    
print(f"Total files modified: {modified_count}")
