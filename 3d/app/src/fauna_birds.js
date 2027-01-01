// Ring-necked pheasant, mallard drake and greylag goose. Folded feathers
// follow the flanks and are part of the torso batch even while swimming.
const white = 0xf6f1dc, coal = 0x262326, brown = 0x594330;
const sides = [-1, 1];

function plumage(m, goose, pheasant) {
  const {loft, fine, far} = m;
  const c = pheasant ? 0xb6672f : goose ? 0x988878 : 0xb8b5ae;
  const breast = pheasant ? 0x984224 : goose ? 0xb8a89a : 0x763922;
  const back = pheasant ? 0x784223 : goose ? 0x736258 : 0x50483f;
  const k = goose ? 1.23 : pheasant ? 1.12 : 1;
  const row = (x,y,r,b,h) => [x*k,y*k,r*k,b*k,h];
  loft('x',[
    row(-.39,.071,0,0,coal),row(-.314,.05,.053,.082,coal),row(-.228,.023,.093,.119,c),
    row(-.107,-.003,.122,.14,c),row(.024,-.012,.14,.146,c),row(.123,-.006,.139,.14,breast),
    row(.213,.015,.114,.111,breast),row(.266,.038,.074,.068,breast),row(.279,.053,0,0,breast)
  ],[14,10,7],(h,u,v,x)=>{
    if (x<-.27*k && !pheasant) return goose?white:coal;
    if (u<-.73 && !pheasant) return white;
    if (u>.52 && x<.12*k) return back;
    return h;
  });
  // Tail vanes, long and barred on the pheasant.
  if (pheasant) {
    const bars=[];
    for(let j=0; j< (fine?15:5); j++){
      const t=j/(fine?14:4);
      bars.push([-.966+.74*t,.047+t*.037,j?.012:0,j?.019+.082*t:0,j%2?0xa07842:0x503821]);
    }
    bars.push([-.182,.043,0,0,brown]);
    loft('x',bars,[8,6,4]);
  } else if(!goose && !far) {
    loft('y',[[.051,-.3,.023,.039,coal],[.094,-.336,.011,.022,coal],[.124,-.308,.008,.012,coal],[.141,-.275,0,0,coal]],[6,4]);
  }
  for (const s of sides) {

    const wing = [[-.376,.067,0,0,coal,.044],[-.271,.059,.034,.031,coal,.082],[-.148,.051,.065,.045,back,.105],
      [-.04,.047,.075,.044,back,.111],[.057,.063,.057,.033,back,.103],[.122,.065,0,0,c,.074]];
    loft('x',wing.map(([x,y,a,b,h,w])=>[x*k,y*k,a*k,b*k,h,w*k]),[10,7,5],
      (h,u,v,x)=>x>-.235*k&&u>-.15?(pheasant?0x98512d:goose?0x807268:0x897d70):h,s);
    if (!pheasant && !goose && !far) {
      loft('x',[[-.266,.042,0,0,white,.117],[-.244,.042,.021,.005,white,.128],[-.231,.041,.022,.006,0x173576,.132],
        [-.18,.038,.024,.007,0x2d48a5,.148],[-.153,.042,.022,.006,white,.155],[-.142,.04,0,0,white,.155]],[7,5],null,s);
    }
    if (fine) {
      // Two layers of tapering coverts, each with a lighter trailing edge.
      const rim=pheasant?0xcf9c66:goose?0xc0ab94:0xa69b8d;
      for(let j=0;j<5;j++){
        const x=-.176+j*.047, y=.056+j*.005;
        const w=.149-Math.pow(j-2.25,2)*.004;
        loft('x',[[x-.06,y-.018,0,0,rim,w-.011],[x-.039,y-.009,.018,.005,rim,w+.004],
          [x-.03,y-.005,.021,.007,back,w+.004],[x+.034,y+.012,.021,.009,back,w-.004],
          [x+.077,y+.023,0,0,back,w-.028]].map(([d,t,a,b,h,z])=>[d*k,t*k,a*k,b*k,h,z*k]),[4],null,s);
      }
    }
  }
}

function head(m,goose,pheasant,flight) {
  const {loft,oval,far,fine}=m;
  const green=pheasant?0x185047:0x11614e, neck=goose?0x9e8b77:green;
  const a=flight?.361:goose?.156:pheasant?.142:.137, b=flight?.104:goose?.305:pheasant?.165:.196;
  const bill=goose?0xe17a3e:pheasant?0xf1c477:0xdeb031;
  if(flight) {
    loft('x',[[-.083,0,0,0,neck],[.042,.041,.106,.09,neck],[.142,.057,.069,.063,neck],
      [.23,.084,.052,.053,neck],[.298,.098,.056,.055,neck],[.363,.104,0,0,neck]],
      [10,7,5],(h,u)=>u>.5?0x796953:u<-.45?0xc6b39a:h);
  } else if(goose){
    loft('y',[[-.067,-.03,0,0,neck],[.03,.012,.107,.091,0xc0af99],[.121,.054,.069,.064,neck],
      [.211,.054,.053,.052,neck],[.282,.083,.059,.058,neck],[.332,.126,.055,.053,neck],[.351,.149,0,0,neck]],
      [12,8,6],(h,u)=>u<-.47?0x796953:u>.45?0xc6b39a:h);
  } else {
    loft('y',[[-.075,-.04,0,0,brown],[.006,-.006,.108,.089,0x78391f],[.086,.024,.073,.065,0x78391f],
      [.092,.028,.069,.062,white],[.11,.037,.065,.061,white],[.116,.039,.063,.058,green],
      [.158,.076,.068,.058,green],[.206,.106,0,0,green]],[12,9,6],(h,u,v,y)=>u<-.6&&y>.115?0x132f30:h);
  }
  loft('x',[[a-.108,b-.023,0,0,neck],[a-.061,b-.002,.071,.062,neck],[a-.003,b,.085,.074,neck],
    [a+.046,b-.005,.067,.06,neck],[a+.079,b-.013,.037,.036,neck],[a+.094,b-.022,0,0,neck]],
    [14,10,7],(h,u)=>u>.63?(goose?0x756658:0x112e30):u<-.7?(goose?0xd0bfab:0x103b38):h);
  const length = pheasant?.136:goose?.19:.201;
  loft('x',[[a+.036,b-.023,0,0,bill],[a+.071,b-.017,goose?.047:.029,.037,bill],[a+.113,b-.032,goose?.032:.017,.036,bill],
    [a+length-.021,b-.042,pheasant?.011:.014,pheasant?.009:.038,goose?0xf8bf97:bill],[a+length,b-.046,0,0,pheasant?bill:coal]],
    [10,7,5],(h,u)=>u<-.6?0x985028:h);
  for(const s of sides) {
    if (pheasant) {
      oval(0xbc3524,a+.019,b+.002,s*.061,.056,.042,.017);
      if(!far) oval(0x122e29,a-.073,b+.049,s*.036,.051,.015,.013,-.031);
    }
    if(!far) {
      const z=pheasant?.079:.067;
      if(fine) oval(pheasant?0xf5b438:0xa18858,a+.034,b+.018,s*z,.017,.016,.006);
      oval(0x0f0d09,a+.034,b+.018,s*(z+.004),.012,.013,.008);
      if(fine){
        oval(white,a+.038,b+.022,s*(z+.011),.0028,.003,.0019);
        oval(brown,a+.109,b-.024,s*.034,.009,.004,.002,-.002);
      }
    }
  }
}

function wing(m,s,goose,pheasant) {
  const {loft,far,fine}=m, k=goose?1.24:pheasant?1.25:1;
  const c=goose?0x8d8279:pheasant?0xb67137:0x736b61;
  const outer=pheasant?0x754127:0x39383a;
  const sections=[[0,0,.062,.043,c,.002],[.109,.001,.146,.041,c,.018],[.252,.053,.159,.033,c,.036],
    [.371,.079,.146,.025,c,.037],[.478,.047,.13,.018,outer,.021],[.593,-.032,.094,.012,outer,-.008],[.691,-.141,0,0,outer,-.036]];
  loft('z',sections.map(([d,x,a,b,h,y])=>[d*k,x*k,a*k,b*k,h,y*k]),[10,7,5],
    (h,u,v,d)=>u<-.51?(d>.16*k&&d<.417*k&&!goose&&!pheasant?0x26428f:outer):v<-.4?0xcebfaa:h,s);
  if(far)return;
  const count=fine?6:4;
  for(let j=0;j<count;j++){
    const f=j/(count-1), x=(-.075+.235*f)*k, reach=(.555+.165*Math.sin(f*2.12))*k;
    const w=(fine?.039:.053)*k;
    loft('z',[[.368*k,x,0,0,c,.037*k],[.462*k,x-.032*k,w,.009,outer,.022*k],
      [reach-.051*k,x-(.087+.042*f)*k,w*.68,.009,j%2?outer:c,-.015*k],
      [reach,x-(.136+.035*f)*k,0,0,outer,-.025*k]],[5,4],null,s);
  }
}

function foot(m, goose, h) {
  const c=goose?0xe59772:0xf58c26;
  m.loft('y',[[-h+.008,.006,.018,.018,c],[-h+.07,-.029,.014,.014,c],[-.052,.008,.024,.021,c],[.008,.01,0,0,c]],[7,5,4]);
  m.loft('x',[[-.025,-h+.015,0,0,c],[.012,-h+.018,.013,.018,c],[.105,-h+.011,.008,.056,c],[.14,-h+.01,0,0,c]],[8,6,4]);
}

export function bird(i,part){
  const goose=i===5, pheasant=i===3, h=goose?.308:pheasant?0:.243;
  part(0,h,0,m=>plumage(m,goose,pheasant));
  part(goose?.196:.146,h+.041,0,m=>head(m,goose,pheasant,false),
    goose ? m=>head(m,true,false,true) : null);
  for(const s of sides) part(.005,h+.061,s*.079,m=>wing(m,s,goose,pheasant));
  if (!pheasant) for(const s of sides) part(.019,h-.065,s*.056,m=>foot(m,goose,h-.065));
}
