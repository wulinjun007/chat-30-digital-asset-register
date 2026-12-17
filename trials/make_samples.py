# 构造 7 个小样本文件（全部是假的内容），给 t3 用
import io, zipfile, pathlib
from PIL import Image
d = pathlib.Path(__file__).parent / "samples"; d.mkdir(exist_ok=True)
im = Image.new("RGB", (64, 48), (35, 77, 58))
im.save(d / "photo.png"); im.save(d / "photo.jpg", quality=80)
im.save(d / "renamed.jpg", format="PNG")          # 扩展名是 .jpg，内容其实是 PNG
im.save(d / "contract.pdf")                         # Pillow 生成的一页 PDF（虚构）
(d / "notes.md").write_text("# 读书笔记（构造示例）\n\n- 第一条\n", encoding="utf-8")
(d / "register.csv").write_text("名称,类别,重要程度\n示例,其他,低\n", encoding="utf-8")
with zipfile.ZipFile(d / "export.zip", "w") as z: z.writestr("readme.txt", "构造的导出包\n")
print(sorted(p.name for p in d.iterdir()))
