const allowedTags = new Set(['article','section','div','p','h2','h3','strong','em','small','span','ul','ol','li','blockquote','hr','br']);
const allowedProperties = new Set([
  'color','background-color','border-color','border-style','border-width','border-radius',
  'margin','padding','font-size','font-style','font-weight','line-height','letter-spacing','text-align'
]);

function customDocument(html,css,ink) {
  // Parse inertly and rebuild only static content in a fresh document.
  const doc=document.implementation.createHTMLDocument('');
  const template=doc.createElement('template');
  template.innerHTML=String(html||'').slice(0,2000);
  const notes=new Set();
  function copy(source,parent) {
    if(source.nodeType===3) {parent.append(doc.createTextNode(source.textContent));return;}
    if(source.nodeType!==1)return;
    if(!allowedTags.has(source.localName)||source.namespaceURI!=='http://www.w3.org/1999/xhtml') {
      notes.add('some elements were removed. use headings, paragraphs, lists, and basic text styling.');
      return;
    }
    const el=doc.createElement(source.localName);
    if(source.hasAttribute('class')) {
      const classes=source.className.split(/\s+/).filter(value=>/^[a-z][a-z0-9_-]{0,30}$/i.test(value)).slice(0,6);
      if(classes.length)el.className=classes.join(' ');
    }
    if([...source.attributes].some(attr=>attr.name!=='class'))notes.add('only class attributes are supported.');
    parent.append(el);
    for(const child of source.childNodes)copy(child,el);
  }
  for(const n of template.content.childNodes)copy(n,doc.body);
  const rules=[];
  if(css) {
    const sheet=new CSSStyleSheet();
    sheet.replaceSync(String(css).slice(0,2000).replace(/@import\b[^;]*/gi,''));
    for(const rule of [...sheet.cssRules].slice(0,24)) {
      if(rule.type!==1||!/^[a-z0-9_. ,>+~#-]+$/i.test(rule.selectorText)) {
        notes.add('use simple element or class selectors in custom CSS.');
        continue;
      }
      const declarations=[];
      for(const property of rule.style) {
        const value=rule.style.getPropertyValue(property);
        if(allowedProperties.has(property)&&/^[a-z0-9 #.,%()+/\-]+$/i.test(value)&&!/\b(?:url|image|var|attr)\s*\(/i.test(value)) declarations.push(property+':'+value);
        else notes.add('some CSS properties or values were removed.');
      }
      if(declarations.length)rules.push(rule.selectorText+'{'+declarations.join(';')+'}');
    }
    if(!rules.length)notes.add('no supported CSS rules were found.');
  }
  const policy=doc.createElement('meta');
  policy.httpEquiv='Content-Security-Policy';
  policy.content="default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'";
  const style=doc.createElement('style');
  style.textContent='html{overflow:auto}body{margin:0;padding:10px;overflow-wrap:anywhere;font:15px system-ui'+(/^#[0-9a-f]{6}$/i.test(ink||'')?';color:'+ink:'')+'}'+rules.join('');
  doc.head.append(policy,style);
  return {srcdoc:'<!doctype html>'+doc.documentElement.outerHTML,notes:[...notes]};
}

export function customProfilePanel(html,css,ink) {
  const {srcdoc,notes}=customDocument(html,css,ink);
  const frame=document.createElement('iframe');
  frame.title='Member-designed profile section';
  frame.setAttribute('sandbox','');
  frame.setAttribute('referrerpolicy','no-referrer');
  frame.tabIndex=-1;
  frame.srcdoc=srcdoc;
  return {frame,notes};
}
