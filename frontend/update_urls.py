import os
import re

src_dir = 'src'
replacement = '`${import.meta.env.VITE_API_URL || "http://127.0.0.1:8000"}`'
replacement_plain_string = '`${import.meta.env.VITE_API_URL || "http://127.0.0.1:8000"}`'

for root, _, files in os.walk(src_dir):
    for f in files:
        if f.endswith('.ts') or f.endswith('.tsx'):
            filepath = os.path.join(root, f)
            with open(filepath, 'r', encoding='utf-8') as file:
                content = file.read()
            
            # Cases to replace:
            # "http://127.0.0.1:8000/..."
            # 'http://127.0.0.1:8000/...'
            # `http://127.0.0.1:8000/...`
            
            # For backticks, if it's already inside a template literal:
            content = re.sub(r'(`|"\')?http://127\.0\.0\.1:8000(/?)', 
                             lambda m: f"${{import.meta.env.VITE_API_URL || 'http://127.0.0.1:8000'}}{m.group(2)}" if m.group(1) == '`' else f"`${{import.meta.env.VITE_API_URL || 'http://127.0.0.1:8000'}}{m.group(2)}",
                             content)

            # Some files might have `axios.get("http://127.0.0.1:8000/...")`
            # Re-read and write with safe manual replacement:
            with open(filepath, 'r', encoding='utf-8') as file:
                lines = file.readlines()
                
            new_lines = []
            changed = False
            for line in lines:
                if "http://127.0.0.1:8000" in line:
                    changed = True
                    # Let's replace "http://127.0.0.1:8000..." with `${...}...`
                    
                    # 1. Backticks `http://127.0.0.1:8000` -> `${import...}`
                    line = line.replace('`http://127.0.0.1:8000', '`${import.meta.env.VITE_API_URL || "http://127.0.0.1:8000"}')
                    
                    # 2. Quotes "http://127.0.0.1:8000..." -> `${import...}...`
                    line = re.sub(r'"http://127\.0\.0\.1:8000([^"]*)"', r'`${import.meta.env.VITE_API_URL || "http://127.0.0.1:8000"}\1`', line)
                    
                    # 3. Single Quotes 'http://127.0.0.1:8000...' -> `${import...}...`
                    line = re.sub(r"'http://127\.0\.0\.1:8000([^']*)'", r"`${import.meta.env.VITE_API_URL || 'http://127.0.0.1:8000'}\1`", line)
                    
                    # 4. Bare string (if someone did fetch(http://...) which is invalid JS but just in case)
                    pass
                new_lines.append(line)
                
            if changed:
                with open(filepath, 'w', encoding='utf-8') as file:
                    file.writelines(new_lines)
                print(f"Updated {filepath}")
