# Run after changing any script: python3 stamp.py
import hashlib, re
names = ['geom.js', 'surf.js', 'viewer.js']
v = hashlib.sha1(b''.join(open(n, 'rb').read() for n in names)).hexdigest()[:8]
page = open('index.html').read()
page = re.sub(r'src="(geom|surf|viewer)\.js(\?v=\w+)?"', lambda m: 'src="%s.js?v=%s"' % (m.group(1), v), page)
open('index.html', 'w').write(page)
