/**
 * 轻量级代码语法高亮器（零依赖）
 * 支持：javascript/typescript, python, html/xml, css, json, bash/shell,
 *       sql, java, c/cpp, go, rust, yaml
 */
'use strict';
(function (global) {
  function esc(s) {
    return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  }

  const ALIASES = {
    js: 'javascript', jsx: 'javascript', mjs: 'javascript', cjs: 'javascript',
    ts: 'typescript', tsx: 'typescript',
    py: 'python', python3: 'python',
    html: 'html', xml: 'html', htm: 'html', svg: 'html',
    sh: 'bash', shell: 'bash', zsh: 'bash', bat: 'bash',
    c: 'c', h: 'c', cpp: 'cpp', cc: 'cpp', cxx: 'cpp', hpp: 'cpp',
    yml: 'yaml',
    md: 'text', markdown: 'text', txt: 'text', text: 'text', plain: 'text',
    diff: 'text'
  };

  function token(name) {
    return function (m) { return name; };
  }

  function identToken(m) {
    return 'tok-v';
  }

  const LANGUAGES = {
    javascript: {
      keywords: ['async','await','break','case','catch','class','const','continue','debugger','default','delete','do','else','export','extends','finally','for','function','if','import','in','instanceof','let','new','of','return','static','super','switch','throw','try','typeof','var','void','while','with','yield','enum','implements','interface','package','private','protected','public','abstract','readonly'],
      types: ['string','number','boolean','any','unknown','never','void','object','symbol','bigint','undefined','null','Array','Promise','Map','Set','WeakMap','WeakSet','Date','RegExp','Error','Function','Record','Partial','Required','Readonly','Pick','Omit','Exclude','ReturnType','Parameters','JSON','Math','console'],
      patterns: [
        { re: /\/\/.*$/y, fn: token('tok-c') },
        { re: /\/\*[\s\S]*?\*\//y, fn: token('tok-c') },
        { re: /"(?:[^"\\\n]|\\.)*"/y, fn: token('tok-s') },
        { re: /'(?:[^'\\\n]|\\.)*'/y, fn: token('tok-s') },
        { re: /`(?:[^`\\]|\\.)*`/y, fn: token('tok-s') },
        { re: /\b\d[\d_]*(?:\.\d+)?(?:[eE][+-]?\d+)?[n]?\b/y, fn: token('tok-n') },
        { re: /\b(?:true|false|null|undefined|NaN|Infinity)\b/y, fn: token('tok-b') }
      ]
    },
    typescript: null, // 继承 javascript
    python: {
      keywords: ['False','None','True','and','as','assert','async','await','break','class','continue','def','del','elif','else','except','finally','for','from','global','if','import','in','is','lambda','nonlocal','not','or','pass','raise','return','try','while','with','yield','match','case'],
      types: ['str','int','float','bool','list','dict','tuple','set','bytes','object','type','self','cls','Any','Optional','Union','List','Dict','Tuple','Set','Callable','Iterable','Iterator','Generator','TypeVar','Literal','Final','Protocol'],
      patterns: [
        { re: /#[^\n]*$/y, fn: token('tok-c') },
        { re: /"""(?:[^"\\]|\\.|"(?!""))*"""|'''(?:[^'\\]|\\.|'(?!''))*'''/y, fn: token('tok-s') },
        { re: /"(?:[^"\\\n]|\\.)*"/y, fn: token('tok-s') },
        { re: /'(?:[^'\\\n]|\\.)*'/y, fn: token('tok-s') },
        { re: /\b\d[\d_]*(?:\.\d+)?(?:[eE][+-]?\d+)?[jJ]?\b/y, fn: token('tok-n') },
        { re: /@[\w.]+/y, fn: token('tok-t') },
        { re: /\b(?:def|class)\s+([A-Za-z_]\w*)/y, fn: token('tok-f') },
        { re: /\b(?:print|len|range|enumerate|zip|map|filter|sorted|sum|min|max|abs|type|isinstance|issubclass|hasattr|getattr|setattr|str|int|float|bool|list|dict|tuple|set|open|input|repr|format|super|property|staticmethod|classmethod|frozenset|iter|next|all|any|reversed|vars|dir|id|hash|round|divmod|pow|oct|hex|bin|ord|chr|bytes|bytearray|memoryview|slice|object)\b/y, fn: token('tok-f') },
        { re: /\b(?:True|False|None)\b/y, fn: token('tok-b') }
      ]
    },
    html: {
      keywords: [],
      types: [],
      patterns: [
        { re: /<!--[\s\S]*?-->/y, fn: token('tok-c') },
        { re: /<!DOCTYPE[^>]*>/iy, fn: token('tok-k') },
        { re: /<\/?[a-zA-Z][\w-]*/y, fn: token('tok-k') },
        { re: /[\w-]+(?==)/y, fn: token('tok-a') },
        { re: /"[^"]*"|'[^']*'/y, fn: token('tok-s') },
        { re: /[>\/]/y, fn: token('tok-o') }
      ]
    },
    css: {
      keywords: ['important'],
      types: [],
      patterns: [
        { re: /\/\*[\s\S]*?\*\//y, fn: token('tok-c') },
        { re: /"[^"]*"|'[^']*'/y, fn: token('tok-s') },
        { re: /#[0-9a-fA-F]{3,8}\b/y, fn: token('tok-n') },
        { re: /\b\d+(?:\.\d+)?(?:px|em|rem|vh|vw|vmin|vmax|%|s|ms|deg|fr|ch|ex|pt|pc|cm|mm|in)?\b/y, fn: token('tok-n') },
        { re: /[.#]?[a-zA-Z_-][\w-]*(?=\s*\{)|[.#][a-zA-Z_-][\w-]*/y, fn: token('tok-t') },
        { re: /[\w-]+(?=\s*:)/y, fn: token('tok-a') },
        { re: /::?[\w-]+/y, fn: token('tok-f') },
        { re: /\b(?:var|calc|min|max|clamp|rgb|rgba|hsl|hsla|url|linear-gradient|radial-gradient|repeat|translate|scale|rotate)\b/y, fn: token('tok-f') },
        { re: /[{};:,()]/y, fn: token('tok-o') }
      ]
    },
    json: {
      keywords: [],
      types: [],
      patterns: [
        { re: /"(?:[^"\\]|\\.)*"(?=\s*:)/y, fn: token('tok-a') },
        { re: /"(?:[^"\\]|\\.)*"/y, fn: token('tok-s') },
        { re: /-?\b\d[\d_]*(?:\.\d+)?(?:[eE][+-]?\d+)?\b/y, fn: token('tok-n') },
        { re: /\b(?:true|false|null)\b/y, fn: token('tok-b') },
        { re: /[{}[\],:]/y, fn: token('tok-o') }
      ]
    },
    bash: {
      keywords: ['if','then','else','elif','fi','for','while','until','do','done','case','esac','function','in','select','time','coproc','return','local','export','source','alias','declare','readonly','shift','set','unset','trap','exit'],
      types: ['true','false'],
      patterns: [
        { re: /#[^\n]*$/y, fn: token('tok-c') },
        { re: /"(?:[^"\\\n]|\\.)*"/y, fn: token('tok-s') },
        { re: /'(?:[^'\\\n]|\\.)*'/y, fn: token('tok-s') },
        { re: /\$\{?[A-Za-z_]\w*\}?/y, fn: token('tok-v') },
        { re: /\b\d+\b/y, fn: token('tok-n') },
        { re: /\b(?:echo|cd|ls|cat|grep|sed|awk|find|rm|cp|mv|mkdir|touch|chmod|chown|sudo|git|curl|wget|tar|gzip|head|tail|wc|sort|uniq|cut|tr|tee|xargs|kill|ps|top|df|du|export|source|alias|set|unset|printf|read|test|\[)\b/y, fn: token('tok-f') },
        { re: /\b(?:true|false|null)\b/y, fn: token('tok-b') }
      ]
    },
    sql: {
      keywords: ['SELECT','INSERT','UPDATE','DELETE','FROM','WHERE','AND','OR','NOT','IN','EXISTS','BETWEEN','LIKE','IS','NULL','JOIN','LEFT','RIGHT','INNER','OUTER','FULL','CROSS','ON','AS','GROUP','BY','ORDER','HAVING','LIMIT','OFFSET','DISTINCT','UNION','ALL','CASE','WHEN','THEN','ELSE','END','CREATE','TABLE','DROP','ALTER','ADD','COLUMN','INDEX','VIEW','PRIMARY','KEY','FOREIGN','REFERENCES','CONSTRAINT','DEFAULT','UNIQUE','CHECK','TRIGGER','PROCEDURE','FUNCTION','BEGIN','COMMIT','ROLLBACK','GRANT','REVOKE','SET','VALUES','INTO','WITH','RECURSIVE','ASC','DESC'],
      types: ['INT','INTEGER','BIGINT','SMALLINT','TINYINT','DECIMAL','NUMERIC','FLOAT','REAL','DOUBLE','CHAR','VARCHAR','TEXT','BLOB','DATE','DATETIME','TIMESTAMP','TIME','BOOLEAN','SERIAL','UUID','JSON','JSONB','ENUM','MONEY'],
      patterns: [
        { re: /--[^\n]*$/y, fn: token('tok-c') },
        { re: /\/\*[\s\S]*?\*\//y, fn: token('tok-c') },
        { re: /"(?:[^"\\\n]|\\.)*"|'(?:[^'\\\n]|\\.)*'/y, fn: token('tok-s') },
        { re: /\b\d+(?:\.\d+)?\b/y, fn: token('tok-n') }
      ],
      caseInsensitiveKeywords: true
    },
    java: {
      keywords: ['abstract','assert','boolean','break','byte','case','catch','char','class','const','continue','default','do','double','else','enum','extends','final','finally','float','for','goto','if','implements','import','instanceof','int','interface','long','native','new','package','private','protected','public','return','short','static','strictfp','super','switch','synchronized','this','throw','throws','transient','try','void','volatile','while','var','record','sealed','permits','yield'],
      types: ['String','Object','Integer','Long','Double','Float','Boolean','Character','Byte','Short','Void','List','Map','Set','ArrayList','HashMap','HashSet','Optional','Stream','Collection','Arrays','Math','System','Exception','RuntimeException','Throwable'],
      patterns: [
        { re: /\/\/.*$/y, fn: token('tok-c') },
        { re: /\/\*[\s\S]*?\*\//y, fn: token('tok-c') },
        { re: /"(?:[^"\\\n]|\\.)*"/y, fn: token('tok-s') },
        { re: /'(?:[^'\\\n]|\\.)'/y, fn: token('tok-s') },
        { re: /\b\d[\d_]*(?:\.\d+)?[fFdDlL]?\b/y, fn: token('tok-n') },
        { re: /\b(?:true|false|null)\b/y, fn: token('tok-b') }
      ]
    },
    c: {
      keywords: ['auto','break','case','char','const','continue','default','do','double','else','enum','extern','float','for','goto','if','inline','int','long','register','restrict','return','short','signed','sizeof','static','struct','switch','typedef','union','unsigned','void','volatile','while','_Bool','_Complex','_Imaginary'],
      types: ['size_t','ssize_t','int8_t','uint8_t','int16_t','uint16_t','int32_t','uint32_t','int64_t','uint64_t','FILE','NULL','bool','true','false'],
      patterns: [
        { re: /\/\/.*$/y, fn: token('tok-c') },
        { re: /\/\*[\s\S]*?\*\//y, fn: token('tok-c') },
        { re: /"(?:[^"\\\n]|\\.)*"/y, fn: token('tok-s') },
        { re: /'(?:[^'\\\n]|\\.)'/y, fn: token('tok-s') },
        { re: /\b\d[\d_]*(?:\.\d+)?[uUlLfF]*\b/y, fn: token('tok-n') },
        { re: /#\s*[\w]+/y, fn: token('tok-k') }
      ]
    },
    cpp: {
      keywords: ['alignas','alignof','and','and_eq','asm','auto','bitand','bitor','bool','break','case','catch','char','char16_t','char32_t','class','compl','concept','const','constexpr','const_cast','continue','co_await','co_return','co_yield','decltype','default','delete','do','double','dynamic_cast','else','enum','explicit','export','extern','false','float','for','friend','goto','if','inline','int','long','mutable','namespace','new','noexcept','not','not_eq','nullptr','operator','or','or_eq','private','protected','public','register','reinterpret_cast','requires','return','short','signed','sizeof','static','static_assert','static_cast','struct','switch','template','this','thread_local','throw','true','try','typedef','typeid','typename','union','unsigned','using','virtual','void','volatile','wchar_t','while','xor','xor_eq'],
      types: ['std','string','vector','map','unordered_map','set','unordered_set','list','deque','array','pair','tuple','optional','variant','unique_ptr','shared_ptr','weak_ptr','function','string_view','size_t','int8_t','uint8_t','int16_t','uint16_t','int32_t','uint32_t','int64_t','uint64_t','FILE','NULL'],
      patterns: [
        { re: /\/\/.*$/y, fn: token('tok-c') },
        { re: /\/\*[\s\S]*?\*\//y, fn: token('tok-c') },
        { re: /"(?:[^"\\\n]|\\.)*"/y, fn: token('tok-s') },
        { re: /'(?:[^'\\\n]|\\.)'/y, fn: token('tok-s') },
        { re: /\b\d[\d_]*(?:\.\d+)?[uUlLfF]*\b/y, fn: token('tok-n') },
        { re: /#\s*[\w]+/y, fn: token('tok-k') }
      ]
    },
    go: {
      keywords: ['break','case','chan','const','continue','default','defer','else','fallthrough','for','func','go','goto','if','import','interface','map','package','range','return','select','struct','switch','type','var'],
      types: ['string','int','int8','int16','int32','int64','uint','uint8','uint16','uint32','uint64','uintptr','byte','rune','float32','float64','complex64','complex128','bool','error','any','nil','true','false','make','new','len','cap','append','copy','delete','panic','recover','print','println','fmt','strings','strconv','os','io','time','json','http','context'],
      patterns: [
        { re: /\/\/.*$/y, fn: token('tok-c') },
        { re: /\/\*[\s\S]*?\*\//y, fn: token('tok-c') },
        { re: /"(?:[^"\\\n]|\\.)*"/y, fn: token('tok-s') },
        { re: /'(?:[^'\\\n]|\\.)'/y, fn: token('tok-s') },
        { re: /`(?:[^`\\]|\\.)*`/y, fn: token('tok-s') },
        { re: /\b\d[\d_]*(?:\.\d+)?\b/y, fn: token('tok-n') }
      ]
    },
    rust: {
      keywords: ['as','async','await','break','const','continue','crate','dyn','else','enum','extern','false','fn','for','if','impl','in','let','loop','match','mod','move','mut','pub','ref','return','self','Self','static','struct','super','trait','true','type','unsafe','use','where','while'],
      types: ['i8','i16','i32','i64','i128','isize','u8','u16','u32','u64','u128','usize','f32','f64','bool','char','str','String','Vec','Option','Result','Box','Rc','Arc','RefCell','HashMap','HashSet','BTreeMap','BTreeSet','slice','Iterator','impl','Fn','FnMut','FnOnce','Some','None','Ok','Err','println','print','format','vec','String::from'],
      patterns: [
        { re: /\/\/.*$/y, fn: token('tok-c') },
        { re: /\/\*[\s\S]*?\*\//y, fn: token('tok-c') },
        { re: /"(?:[^"\\\n]|\\.)*"/y, fn: token('tok-s') },
        { re: /'(?:[^'\\\n]|\\.)*'/y, fn: token('tok-s') },
        { re: /\b\d[\d_]*(?:\.\d+)?\b/y, fn: token('tok-n') },
        { re: /#!?\[[\s\S]*?\]/y, fn: token('tok-c') }
      ]
    },
    yaml: {
      keywords: [],
      types: [],
      patterns: [
        { re: /#[^\n]*$/y, fn: token('tok-c') },
        { re: /"(?:[^"\\\n]|\\.)*"|'(?:[^'\\\n]|\\.)*'/y, fn: token('tok-s') },
        { re: /\b\d[\d_]*(?:\.\d+)?\b/y, fn: token('tok-n') },
        { re: /\b(?:true|false|null|yes|no|on|off)\b/y, fn: token('tok-b') },
        { re: /^[\w][\w .-]*(?=\s*:)/my, fn: token('tok-a') },
        { re: /[&*][\w-]+/y, fn: token('tok-t') },
        { re: /[-|>]/y, fn: token('tok-o') }
      ]
    },
    text: {
      keywords: [],
      types: [],
      patterns: []
    }
  };

  LANGUAGES.typescript = LANGUAGES.javascript;

  function makePatterns(lang) {
    const kw = new RegExp('\\b(?:' + lang.keywords.join('|') + ')\\b', lang.caseInsensitiveKeywords ? 'iy' : 'y');
    const types = new RegExp('\\b(?:' + lang.types.join('|') + ')\\b', lang.caseInsensitiveKeywords ? 'iy' : 'y');
    const fnCall = /\b[A-Za-z_$][\w$]*\s*(?=\()/y;
    const ident = /\b[A-Za-z_$][\w$]*/y;
    const ws = /\s+/y;
    const other = /./y;

    const patterns = [
      { re: kw, fn: token('tok-k') },
      { re: types, fn: token('tok-t') },
      ...lang.patterns,
      { re: fnCall, fn: token('tok-f') },
      { re: ident, fn: identToken },
      { re: ws, fn: token('') },
      { re: other, fn: token('tok-o') }
    ];
    return patterns;
  }

  const compiled = new Map();
  function getPatterns(name) {
    const lang = LANGUAGES[name];
    if (!lang) return null;
    if (!compiled.has(name)) {
      compiled.set(name, makePatterns(lang));
    }
    return compiled.get(name);
  }

  function normalizeLang(lang) {
    if (!lang) return 'text';
    let name = String(lang).trim().toLowerCase().replace(/[{}].*$/, '');
    name = ALIASES[name] || name;
    return LANGUAGES[name] ? name : 'text';
  }

  /**
   * 将代码高亮为 HTML 字符串（已转义）
   * @param {string} code
   * @param {string} lang
   * @returns {string}
   */
  function highlight(code, lang) {
    const name = normalizeLang(lang);
    const patterns = getPatterns(name);
    if (!patterns || patterns.length === 0) {
      return esc(code);
    }

    let out = '';
    let i = 0;
    const len = code.length;
    while (i < len) {
      let matched = false;
      for (const p of patterns) {
        p.re.lastIndex = i;
        const m = p.re.exec(code);
        if (m && m.index === i && m[0].length > 0) {
          const t = p.fn ? p.fn(m) : 'tok-v';
          const text = esc(m[0]);
          out += t ? '<span class="' + t + '">' + text + '</span>' : text;
          i += m[0].length;
          matched = true;
          break;
        }
      }
      if (!matched) {
        // 不应发生：兜底逐字符
        out += esc(code[i]);
        i++;
      }
    }
    return out;
  }

  global.Highlight = { highlight, normalizeLang };
})(typeof window !== 'undefined' ? window : globalThis);
