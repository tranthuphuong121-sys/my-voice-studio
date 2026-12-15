from composer import FILES,ROOT
from huggingface_hub import hf_hub_download
for name in FILES:
    hf_hub_download("Serveurperso/ACE-Step-1.5-GGUF",name,local_dir=ROOT/"models",revision="666ac70204440867d8c01ba4b119cc79c95b370a")
