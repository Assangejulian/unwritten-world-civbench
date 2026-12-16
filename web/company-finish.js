// Coordinates are in the unposed mesh, so textile marks move with the cloth.
// The packed surface class is shared by full and field geometry.
export function fieldFinish(shader,sky,power,shutter){
  if(shutter){
    shader.uniforms.rotorShutter=shutter;
    shader.vertexShader='uniform float rotorShutter;\n'+shader.vertexShader.replace(
      '#include <project_vertex>',
      '#include <project_vertex>\nif(rotorShutter>.5 && abs(_alloy.y-.717647)<.001)gl_Position=vec4(2.,2.,2.,1.);');
  }
  if(power){
    shader.uniforms.reactor=power;
    shader.fragmentShader='uniform vec3 reactor;\n'+shader.fragmentShader;
  }
  if(sky){
    shader.uniforms.companySky=sky;
    shader.fragmentShader='#define COMPANY_MAP\nuniform vec4 companySky;\n'+shader.fragmentShader;
  }
  if(shader.defines?.COMPANY_HULL){
    shader.vertexShader='varying float vTide;\n'+shader.vertexShader.replace(
      '#include <skinning_vertex>','#include <skinning_vertex>\nvTide=transformed.y;');
    shader.fragmentShader='varying float vTide;\n'+shader.fragmentShader;
  }
  shader.vertexShader='attribute vec4 _alloy; varying vec3 vCut; varying vec4 vStock;\n'+
    shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvCut=position;vStock=_alloy;');
  shader.fragmentShader=`
    varying vec3 vCut;
    varying vec4 vStock;
    float dyeHash(vec3 p){
      p=fract(p*vec3(.1031,.11369,.13787));
      p+=dot(p,p.yxz+19.19);
      return fract((p.x+p.y)*p.z);
    }
    float dye(vec3 p){
      vec3 i=floor(p),f=fract(p);
      f=f*f*(3.0-2.0*f);
      vec2 v=vec2(0.,1.);
      vec4 a=vec4(dyeHash(i),dyeHash(i+v.yxx),dyeHash(i+v.xyx),dyeHash(i+v.yyx));
      vec4 b=vec4(dyeHash(i+v.xxy),dyeHash(i+v.yxy),dyeHash(i+v.xyy),dyeHash(i+1.));
      vec4 r=mix(a,b,f.z);
      return mix(mix(r.x,r.y,f.x),mix(r.z,r.w,f.x),f.y)-.5;
    }
  `+shader.fragmentShader;
  shader.fragmentShader=shader.fragmentShader
    .replace('#include <color_fragment>',`#include <color_fragment>
      float metal=vStock.x;
      float glow=1.-smoothstep(.009,.026,abs(vStock.y-.78824));
      float leather=1.-smoothstep(.038,.12,abs(vStock.y-.604));
      float hideSkin=1.-smoothstep(.036,.103,abs(vStock.y-.149));
      float fur=1.-smoothstep(.01,.038,abs(vStock.y-.03137));
      float hair=1.-smoothstep(.022,.056,abs(vStock.y-.46667));
      float camp=1.-smoothstep(.01,.039,abs(vStock.y-.27451));
      float hide=(1.-step(.1,metal))*(1.-smoothstep(.01,.026,abs(vStock.y-.88235)));
      float linen=max(0.,1.-metal-leather-hideSkin-hair-glow-camp-fur-hide);
      float spread=max(length(dFdx(vCut)),length(dFdy(vCut)));
      float detail=1.-smoothstep(.027,.25,spread);
      float thread=1.-smoothstep(.009,.047,spread);
      float stain=dye(vCut*vec3(2.91,3.1,3.53));
      float scratch=0.,grain=0.,nap=0.;
      if(detail>.001){
        grain=dye(vCut*vec3(23.,34.,19.));
        scratch=dye(vCut*vec3(6.,63.,5.3));
        nap=sin(137.*(vCut.x+vCut.z*.805)+stain*2.)*sin(vCut.y*157.+stain);
      }
      float edge=smoothstep(.297,.786,vStock.z)*(1.-hair)*(1.-hideSkin);
      float stubble=vStock.z*hideSkin;
      if(hideSkin>.01){
        float pores=thread*dye(vCut*vec3(83.,110.,90.));
        float whisker=thread*dye(vCut*vec3(127.,34.,88.));
        float shade=dot(diffuseColor.rgb,vec3(.251,.621,.128));
        vec3 skin=mix(diffuseColor.rgb,vec3(shade),.137)+vec3(.009,.003,.002);
        skin*=vec3(.914,.945,1.)*(1.+.096*pores+.066*grain+.042*stain);
        skin*=1.-stubble*smoothstep(.187,.454,whisker)*.346;
        diffuseColor.rgb=mix(diffuseColor.rgb,skin,hideSkin);
      }
      float filament=vStock.z*42.71+stain*.94;
      float comb=hair*smoothstep(.003,.032,vStock.z)*(1.-smoothstep(.39,3.1,fwidth(filament)));
      float striation=comb*(.221*cos(filament)+.126*sin(filament*1.61));
      float fade=.18*stain+detail*(.246*grain+.148*scratch)+thread*nap*.087*linen;
      float mud=1.-smoothstep(.21,2.24,vCut.y-.373*stain);
      #if defined(COMPANY_HULL) || defined(COMPANY_FLIGHT)
        mud=0.;
      #endif
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(dot(diffuseColor.rgb,vec3(.25,.605,.145))),.022+.061*linen);
      if(camp>.01){
        float dry=dye(vCut*vec3(1.689,1.721,1.376))+.551*stain;
        float wet=dye(vCut*vec3(.619,1.291,1.078)+vec3(2.732,1.42,.968))+.223*stain;
        float soft=.021+.12*min(1.,spread);
        vec3 pigment=mix(vec3(1.216,1.154,.981),vec3(.508,.601,.542),smoothstep(-soft,soft,dry+.024));
        pigment=mix(pigment,vec3(.239,.225,.198),smoothstep(.119-soft,.121+soft,wet));
        #ifdef COMPANY_SCOUT
          // Smaller tan clusters fade to their area average at map scale.
          vec3 local=vCut*vec3(4.557,6.644,4.638);
          float patternMix=dye(local+vec3(stain,wet,dry)*.638);
          float fern=dye(local*1.832+.867*wet);
          float edge=.015+min(.138,.427*spread);
          float dune=dry*.546+patternMix*.942+fern*.325;
          vec3 sand=mix(vec3(1.261,1.22,1.11),vec3(.819,.864,.764),smoothstep(.005-edge,.005+edge,dune));
          sand=mix(sand,vec3(.509,.473,.381),smoothstep(.226-edge,.226+edge,wet+.36*fern+.57*patternMix));
          sand=mix(sand,vec3(1.478,1.412,1.029),smoothstep(.339-edge,.339+edge,fern-.43*dry-.247*wet));
          pigment=mix(vec3(.933,.876,.724),sand*(1.-.212*smoothstep(8.21,9.46,vCut.y)),1.-smoothstep(.086,.455,spread));
        #endif
        #ifdef COMPANY_MOTOR
          vec3 blotch=mix(vec3(1.164,.963,.834),vec3(.39,.571,.414),smoothstep(-soft,soft,dry+.039));
          blotch=mix(blotch,vec3(.212,.209,.184),smoothstep(.121-soft,.13+soft,wet));
          pigment=mix(pigment,blotch,.876);
        #endif
        diffuseColor.rgb*=mix(vec3(1.),pigment,camp);
      }
      if(fur>.01){
        float coat=dye(vCut*vec3(46.,58.,12.)+stain*.214);
        diffuseColor.rgb*=1.+fur*(.166*stain+.13*grain+.26*thread*coat);
      }
      float folds=0.;
      if(hide>.01){
        // A faded, cracked hide follows the posed ear, trunk and leg rings.
        float cut=dye(vCut*vec3(3.44,11.38,6.12)+.61*stain);
        float pore=dye(vCut*vec3(38.,25.,31.)+.717*cut);
        float crease=abs(sin(vCut.y*21.62+2.7*stain+3.1*cut+vCut.z*4.23));
        folds=hide*(.49*cut+.26*pore+.27*thread*grain-.31*(1.-smoothstep(.021,.379,crease))*thread);
        diffuseColor.rgb*=1.+folds*(.314+.488*detail)+.128*hide*stain;
      }
      float patina=metal*detail*(.47*stain+.22*grain+.21*scratch);
      #ifdef COMPANY_STEEL
        // Keep chalking local to the fittings. Broad hull plates take
        // elongated reflections and thin runnels from the rail above.
        float riveted=1.-smoothstep(.004,.012,abs(vStock.y-.74902));
        float welded=1.-smoothstep(.004,.012,abs(vStock.y-.85882));
        float strake=max(riveted,welded);
        patina*=.571-.365*strake;
        fade*=.792-.406*strake;
      #endif
      #ifdef COMPANY_FLIGHT
        patina*=.419;
        fade*=.689;
      #endif
      diffuseColor.rgb*=max(.36,1.+fade*(1.-.896*hideSkin)+patina);
      diffuseColor.rgb*=1.+striation+hair*.099;
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.81,.686,.484),edge*metal*(.067+.26*max(0.,grain)));
      diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(.62,.498,.38)+vec3(.021,.013,.006),mud*(.58+.29*grain));
    `)
    .replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
      float baseR=.882-.567*metal-.299*leather-.107*hideSkin-.14*metal*edge-.177*hair-.209*fur;
      #ifdef COMPANY_ANDROID
        baseR+=.114*metal*(1.-glow);
      #endif
      roughnessFactor=clamp(baseR+detail*(grain*.134+scratch*.157)+stain*.11+
        min(.157,dot(fwidth(vNormal),fwidth(vNormal))*.16),.222,.974);`)
    .replace('#include <metalnessmap_fragment>',`#include <metalnessmap_fragment>
      metalnessFactor=metal*.78;`)
    .replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
      float ridge=detail*(.0039*grain+.0024*scratch+.0031*stain+.0018*striation+.009*folds)+thread*.0022*nap*linen;
      #ifdef COMPANY_ANDROID
        ridge*=.463;
      #endif
      #ifdef COMPANY_FLIGHT
        ridge*=.518;
      #endif
      vec3 dx=dFdx(-vViewPosition),dy=dFdy(-vViewPosition);
      vec3 u=cross(dy,normal),v=cross(normal,dx);
      float area=dot(dx,u);
      vec3 slope=(dFdx(ridge)*u+dFdy(ridge)*v)*sign(area)/max(.0000001,abs(area));
      normal=normalize(normal-clamp(slope,vec3(-.162),vec3(.162))*(1.-.58*hideSkin));`)
    .replace('#include <opaque_fragment>',`
      vec3 viewDir=isOrthographic?vec3(0.,0.,1.):normalize(vViewPosition);
      float rim=pow(1.-saturate(dot(normal,viewDir)),3.0);
      vec3 reflection=inverseTransformDirection(reflect(-viewDir,normal),viewMatrix);
      float horizon=1.-smoothstep(.016,.211,abs(reflection.y+.087));
      vec3 window=mix(vec3(.135,.104,.073),vec3(.402,.505,.588),smoothstep(-.175,.574,reflection.y));
      window+=horizon*vec3(.348,.324,.268)+vec3(.421,.416,.392)*pow(saturate(dot(normal,normalize(vec3(-.51,.32,.79)))),12.);
      vec3 tint=vec3(1.);
      #ifdef COMPANY_MAP
        // A broad fill keeps the camera-facing side legible from overhead.
        // Match the world's dusk, night and cloud cover on both detail levels.
        tint=mix(vec3(1.,.97,.915),vec3(1.,.718,.571),companySky.x);
        tint=mix(tint,vec3(.145,.217,.453),companySky.y)*(1.-.36*companySky.z);
        float sideLight=max(0.,dot(normal,vec3(-.62,.44,.649)));
        outgoingLight+=tint*diffuseColor.rgb*(vec3(.216,.228,.244)+.415*sideLight);
      #endif
      outgoingLight+=tint*diffuseColor.rgb*(metal*window+vec3(.056,.048,.037)*hideSkin+.034);
      outgoingLight+=tint*rim*(.017*linen+.012*leather+.056*metal)*vec3(.878,.926,1.);
      if(fur>.01){
        float glint=pow(saturate(dot(normal,normalize(vec3(-.452,.674,.578)))),12.);
        outgoingLight+=fur*tint*(.036*rim+.061*glint)*vec3(1.086,.929,.829);
      }
      float band=dot(reflection,normalize(vec3(.29,.913,.307)));
      float strip=1.-smoothstep(.009,.129,abs(band-.62));
      vec3 sheen=vec3(.713,.642,.601)*(strip*.67+.293*edge);
      outgoingLight+=metal*tint*sheen*diffuseColor.rgb*(.82+scratch*.67);
      float coast=smoothstep(.526,.958,rim);
      outgoingLight*=1.-coast*metal*.73;
      outgoingLight*=.923+.055*hideSkin+.118*metal;
      outgoingLight*=mix(vec3(1.),clamp(outgoingLight*1.71+.737,.712,1.24),.621*metal);
      outgoingLight+=tint*(hair*diffuseColor.rgb+vec3(.016,.012,.009)*hair)*
        (rim*.275+pow(saturate(dot(normal,normalize(vec3(-.47,.537,.712)))),8.)*.213)*(.92+.45*striation);
      // Retain warm painted planes in the portrait lights. At map distance
      // strong contours shade down so figures still read against dark plots.
      float pencil=1.-smoothstep(.073,.441,saturate(dot(normal,viewDir)));
      float sides=saturate(dot(normal,normalize(vec3(.481,.715,.526))));
      float wash=smoothstep(.061,.716,sides);
      float catching=pow(saturate(dot(normal,normalize(vec3(-.261,.63,.722)))),6.);
      float inkMask=(.291+.56*detail)*pencil*(1.-.563*hideSkin);
      float sketch=mix(.489,.916,detail);
      float softSurface=(1.-metal)*(.71+.29*linen-.375*hideSkin);
      outgoingLight+=tint*diffuseColor.rgb*softSurface*vec3(1.12,.925,.718)*
           (.511*wash+.217*catching)*sketch;
      vec3 paper=outgoingLight;
      float luma=dot(paper,vec3(.256,.631,.113));
      paper=max(vec3(0.),mix(vec3(luma),paper,1.088+.017*linen));
      paper=paper*mix(vec3(.692,.635,.633),vec3(1.119,1.106,1.048),
        smoothstep(.021,.314,luma+.073*wash));
      paper+=tint*vec3(.052,.04,.031)*catching*softSurface;
      outgoingLight=mix(outgoingLight,paper,sketch*(1.-.326*hideSkin));
      // Broad planes read as flesh, with a cooler jaw and a warm grazed edge.
      float browLight=dot(normal,normalize(vec3(-.664,.553,.594)));
      float cheeks=smoothstep(-.162,.46,browLight);
      vec3 flesh=outgoingLight*mix(vec3(.799,.784,.795),vec3(1.032,1.018,1.013),cheeks);
      flesh+=tint*diffuseColor.rgb*vec3(.281,.173,.134)*rim;
      flesh+=tint*vec3(.026,.019,.014)*pow(max(0.,browLight),12.);
      outgoingLight=mix(outgoingLight,flesh,hideSkin*sketch);
      // A single broad daylight plane gives the figure its painted silhouette.
      // Warm highlights pick out the edge of a fold while cool colour stays
      // in the turned plane. Keep the contrast low at the smallest map sizes.
      float sunlight=dot(normal,normalize(vec3(-.537,.767,.431)));
      float terminator=smoothstep(-.26,.645,sunlight+.049*stain);
      float rimLight=pow(saturate(dot(normal,normalize(vec3(.453,.833,-.161)))),4.);
      vec3 ground=mix(vec3(.752,.694,.706),vec3(1.214,1.169,1.11),terminator);
      float ink=detail*(.973-.557*hideSkin);
      vec3 pigment=outgoingLight*ground;
      pigment+=tint*diffuseColor.rgb*vec3(.476,.469,.424)*rimLight;
      float occl=1.-.527*smoothstep(.554,.949,1.-dot(viewDir,normal));
      pigment*=mix(occl,1.,metal*.37);
      pigment*=mix(vec3(.896,.831,.824),vec3(1.107,1.079,1.037),smoothstep(.041,.208,luma));
      pigment+=tint*diffuseColor.rgb*vec3(.124,.117,.109)*smoothstep(.61,.927,sunlight);
      outgoingLight=mix(outgoingLight,pigment,ink);
      outgoingLight=mix(outgoingLight,tint*vec3(.006,.003,.002),inkMask);
      // Suppress unoccluded sky reflection in short-range cavities. Recessed
      // stitched edges retain warm colour even in a grazing light.
      float cavity=smoothstep(.048,.913,1.-vStock.w);
      float depth=cavity*(.54+.27*detail)*(1.-.534*hideSkin);
      outgoingLight*=mix(vec3(1.),vec3(.31,.227,.19),depth);
      #if !defined(COMPANY_HULL) && !defined(COMPANY_GROUND) && !defined(COMPANY_FLIGHT) && !defined(COMPANY_TITAN)
        // Linen, mail and flesh respond differently to the warm key. Retain
        // a cooler fill in the folds, and the local colour of pale textiles.
        float neutral=1.-smoothstep(.14,.56,1.-min(diffuseColor.r,diffuseColor.b)/max(.005,max(diffuseColor.r,diffuseColor.b)));
        float value=dot(outgoingLight,vec3(.231,.663,.106));
        float pale=smoothstep(.211,.697,value);
        float damask=linen*(.226+.774*neutral);
        vec3 robe=outgoingLight*vec3(.897,.957,1.033);
        robe=mix(robe,vec3(.998,.966,.926)*value,.203*damask);
        robe*=1.-.196*pale;
        robe/=vec3(1.)+max(vec3(0.),robe-.62)*.586;
        vec3 muted=mix(outgoingLight,robe,.802*linen+.557*fur+.16*leather+.06*camp);
        float deep=1.-smoothstep(.036,.284,value);
        float broad=pow(max(.0,dot(normal,normalize(vec3(-.351,.583,.733)))),3.);
        vec3 cool=vec3(.026,.027,.029);
        muted+=tint*cool*(.15+.801*broad+.171*rim)*deep*smoothstep(.004,.044,value)*(1.-.918*inkMask)*(1.-depth*.871);
        vec3 cold=mix(muted,vec3(value),.172);
        cold+=tint*vec3(.043,.052,.061)*(.724*broad+.681*strip+.32*horizon)*(1.-.652*cavity);
        cold/=vec3(1.)+.566*max(vec3(0.),cold-.481);
        muted=mix(muted,cold,neutral*metal*smoothstep(.004,.053,value));
        vec3 touch=mix(muted,vec3(1.039,1.054,1.032)*muted,.218*camp);
        // A wide reflected plane through the cheeks and the nose keeps the
        // eye sockets from collapsing into the same value as the beard.
        float temple=dot(normal,normalize(vec3(.711,.281,.644)));
        vec3 reflected=tint*(diffuseColor.rgb*vec3(.184,.122,.101)+vec3(.011,.007,.004));
        touch+=hideSkin*reflected*(.076+.853*smoothstep(-.05,.738,temple))*(1.-cavity*.671);
        touch*=mix(vec3(1.),vec3(1.014,.997,.998),hideSkin);
        touch*=mix(vec3(.913,.905,.891),vec3(1.005,1.017,1.024),smoothstep(.037,.211,value));
        touch+=tint*diffuseColor.rgb*camp*(.195+.322*broad);
        outgoingLight=mix(outgoingLight,touch,.397+.603*detail);
      #endif
      #ifdef COMPANY_GROUND
        // Small dents on rolled plates take colder light than the paint.
        // Keep the scratches in bind space, same as the engraved seams.
        float hard=smoothstep(.206,.562,metal);
        float scars=dye(vCut*vec3(11.1,19.4,11.4));
        float oxidise=smoothstep(.057,.374,stain+.317*scars+.061);
        float chips=smoothstep(.171,.345,scars-.234*stain);
        float glint=pow(saturate(dot(normal,normalize(vec3(-.46,.559,.701)))),22.);
        float steelLine=smoothstep(.07,.749,edge)*(.371+.623*chips)*(1.-.611*cavity);
        float panel=dot(outgoingLight,vec3(.28,.618,.102));
        vec3 enamel=outgoingLight;
        #ifdef COMPANY_MOTOR
          enamel=mix(enamel,vec3(panel),.135+.072*camp);
          enamel*=mix(vec3(.719,.749,.717),vec3(1.048,1.046,1.018),smoothstep(.066,.238,panel));
          enamel*=1.-.143*smoothstep(.287,.751,panel);
          enamel+=vec3(.029,.033,.04)*tint*horizon*.537;
        #else
          enamel+=tint*(.218+.276*viewDir.z)*diffuseColor.rgb;
          enamel+=vec3(.076,.064,.054)*tint*(horizon*.853+.051+glint*.693);
          enamel=mix(enamel,vec3(panel),.097);
        #endif
        enamel*=vec3(.894,.949,1.)+vec3(.201,.079,.021)*oxidise;
        enamel*=1.+detail*(.334*scars+.209*grain);
        enamel+=vec3(.426,.434,.451)*tint*(.382*steelLine+.034*chips*detail+
            (.669*glint+.218*strip+.081*rimLight)*(.587+.163*stain));
        enamel+=tint*vec3(.123,.117,.105)*detail*smoothstep(.718,.984,edge);
        enamel*=1.-.337*depth;
        outgoingLight=mix(outgoingLight,enamel,hard*(1.-.71*inkMask));
      #endif
      #ifdef COMPANY_FLIGHT
        float glass=1.-smoothstep(.004,.016,abs(vStock.y-.870588));
        float high=smoothstep(.046,.334,dot(outgoingLight,vec3(.27,.63,.1)));
        float shine=pow(saturate(dot(normal,normalize(vec3(-.636,.321,.692)))),24.);
        float sunstrip=pow(saturate(dot(normal,normalize(vec3(-.126,.829,.553)))),11.);
        outgoingLight*=mix(vec3(.805,.838,.861),vec3(1.159,1.131,1.071),high);
        outgoingLight+=tint*metal*(.416*shine+.043*sunstrip+.064*rim)*vec3(.734,.677,.517);
        float canopyArc=1.-smoothstep(.018,.072,abs(reflection.y-.568-.034*stain));
        float skyBand=1.-smoothstep(.023,.127,abs(reflection.y-.092-.097*reflection.x));
        if(glass>.001){
          vec3 skyColour=mix(vec3(.038,.052,.073),vec3(.227,.367,.558),smoothstep(.147,.783,reflection.y));
          float lower=1.-smoothstep(.117,.269,reflection.y-.036*stain);
          float catchSun=pow(saturate(dot(reflection,normalize(vec3(.671,.397,-.252)))),27.);
          vec3 blue=skyColour*(1.-.362*lower)+vec3(.613,.745,.749)*.44*horizon;
          blue+=vec3(.73,.913,1.02)*(rim+catchSun+.91*shine);
          vec3 canopy=mix(blue*vec3(.069,.096,.136),blue,.211*high+.196*rim)+.29*diffuseColor.rgb;
          canopy+=.414*vec3(.717,.926,.974)*pow(saturate(dot(normal,normalize(vec3(.182,.718,.619)))),73.);
          #ifdef COMPANY_CABIN
            // Smoked side windows, with a narrow strip of reflected sky
            // travelling over the bowed windscreen as the airframe banks.
            float front=smoothstep(.2,.82,normal.y+.24*normal.z);
            float top=smoothstep(.08,.81,reflection.y);
            float band=1.-smoothstep(.015,.111,abs(reflection.y-.315+.271*reflection.x));
            canopy=mix(vec3(.006,.009,.011),vec3(.056,.105,.192),top);
            canopy*=.619+.421*front;
            canopy+=vec3(.528,.675,.841)*(.164*skyBand+.41*rim+.295*band+.158*canopyArc);
            canopy+=vec3(.979,.913,.764)*(.831*pow(shine,2.32)+.389*pow(catchSun,3.));
          #endif
          #ifdef COMPANY_MATTE
            // A darker lower cockpit, a narrow horizon line and a bright
            // glint above the curved bow. Each slides as the camera turns.
            float glassTop=smoothstep(.1,.74,reflection.y);
            canopy=mix(vec3(.006,.009,.014),vec3(.052,.101,.183),glassTop);
            canopy*=.641+.345*smoothstep(.011,.46,normal.y);
            canopy+=vec3(.356,.525,.671)*(.126*skyBand+.29*rim+.22*canopyArc);
            canopy+=vec3(.962,.893,.738)*(.137*pow(shine,3.)+.66*pow(catchSun,3.));
            canopy*=.59+.47*glassTop;
          #endif
          outgoingLight=mix(outgoingLight,tint*canopy,glass*.969);
        }
        float amber=1.-smoothstep(.004,.017,abs(vStock.y-.831373));
        if(amber>.01){
          float cloudLine=smoothstep(.147,.824,reflection.y);
          vec3 honey=mix(vec3(.027,.013,.008),vec3(.237,.122,.028),cloudLine);
          honey*=.656+.34*smoothstep(.217,.713,normal.y)+.317*stain;
          honey*=.24+.752*smoothstep(.09,.58,reflection.y);
          honey+=vec3(1.,.774,.511)*(rim*.153+.747*pow(shine,2.38)+.053*skyBand+.079*canopyArc);
          outgoingLight=mix(outgoingLight,tint*honey,amber*.918);
        }
        #ifdef COMPANY_MATTE
          float lightness=dot(outgoingLight,vec3(.246,.65,.104));
          float dusk=1.-smoothstep(.05,.166,lightness);
          vec3 graphite=outgoingLight*vec3(.856,.939,1.034);
          graphite+=metal*tint*(dusk*vec3(.012,.019,.029)+sunstrip*.033);
          graphite=mix(graphite,vec3(.817,.914,1.02)*lightness,.151);
          // Keep the dark lacquer readable on broad, flat fins. Concentrate
          // brighter reflections on curved shoulders and raised seams.
          float crest=smoothstep(.059,.479,normal.y);
          float roll=1.-smoothstep(.042,.329,abs(reflection.y-.627));
          float panel=1.-smoothstep(.003,.012,abs(vStock.y-.972549));
          graphite/=1.+lightness*(2.11+3.743*panel);
          graphite*=.763+.411*crest;
          vec3 warm=vec3(.208,.174,.133);
          graphite+=tint*(.216*edge+.094*roll*crest+.067*sunstrip)*warm;
          graphite+=vec3(.168,.178,.199)*tint*(.032*skyBand+.306*strip*crest);
          graphite=mix(graphite,graphite*vec3(.426,.489,.552)+vec3(.004,.005,.007),panel);
          graphite*=vec3(1.023,1.,.946);
          outgoingLight=mix(outgoingLight,graphite,saturate(metal*1.415)*(1.-glass));
          outgoingLight+=vec3(.612,.512,.411)*tint*metal*(1.-glass)*
            (.19*edge*strip+.14*pow(saturate(dot(normal,normalize(vec3(.641,.723,.256)))),41.));
        #endif
      #endif
      #ifdef COMPANY_HULL
        // Finish the moving waterline in posed coordinates. Streaks stay
        // fixed to each strake, even when a paddle dips out of sight.
        #ifndef COMPANY_SUBMERGED
          if(vTide<-.043)discard;
        #endif
        #ifndef COMPANY_STEEL
          // Light travels through sailcloth as well as reflecting from it.
          // Keep the night tint, woven shadows and original insignia.
          float canvas=1.-smoothstep(.003,.011,abs(vStock.y-.992157));
          vec3 fibres=tint*diffuseColor.rgb*(.431+.08*stain+.097*grain+.059*rimLight);
          outgoingLight=mix(outgoingLight,outgoingLight*.578+fibres,canvas);
        #endif
        float glaze=1.-smoothstep(.061,1.631,vTide+.145*stain);
        float streak=dye(vCut*vec3(6.,.452,8.));
        float salt=smoothstep(.05,.42,streak+.34*stain+.19*grain);
        float ripple=1.-smoothstep(.029,.297,abs(vTide-.194+.26*stain));
        outgoingLight*=vec3(.996,1.011,1.029)-glaze*vec3(.349,.083,.013);
        outgoingLight+=tint*(glaze*vec3(.006,.036,.046)+ripple*vec3(.018,.086,.096));
        #ifdef COMPANY_STEEL
          // Cool sky on the upper plates. Under the lip of the deck a
          // broken reflection leaves the rivets and openings in silhouette.
          float glint=clamp(reflection.y*2.1+.448,0.,1.);
          vec3 blue=mix(vec3(.086,.198,.317),vec3(.434,.683,.911),glint);
          float edgeLight=pow(saturate(1.-abs(reflection.y-.497)),14.);
          outgoingLight*=vec3(.892,.958,1.076);
          outgoingLight+=metal*tint*blue*(.063+.157*edgeLight+.092*streak+.096*rim);
          float rust=salt*detail*metal*(.264+.214*glaze);
          outgoingLight=mix(outgoingLight,outgoingLight*vec3(1.091,.633,.441),rust);
          outgoingLight+=glaze*tint*vec3(.011,.053,.087)*salt;
          #ifndef COMPANY_SUBMERGED
            float raised=smoothstep(.082,.5,dot(outgoingLight,vec3(.211,.716,.073)));
            outgoingLight*=mix(vec3(.697,.787,.941),vec3(1.086,1.081,.993),raised);
            float boot=smoothstep(.017,.081,diffuseColor.r-diffuseColor.b);
            float skyFill=.437+.394*glint+.212*rimLight;
            vec3 side=outgoingLight*vec3(.355,.416,.489);
            side+=tint*diffuseColor.rgb*skyFill*vec3(.29,.427,.601);
            side+=tint*vec3(.027,.044,.089)*(.11+.477*edgeLight);
            side*=1.-detail*salt*(.094+.15*riveted);
            side=mix(side,vec3(.181,.045,.038)*tint*(.773+.284*streak)+.132*outgoingLight,boot);
            outgoingLight=mix(outgoingLight,side,strake*(.96-.217*riveted));
          #else
            float lower=1.-smoothstep(.048,2.037,vTide);
            outgoingLight*=mix(vec3(.706,.657,.628),vec3(.421,.281,.279),lower);
            outgoingLight+=tint*vec3(.283,.228,.149)*pow(saturate(dot(normal,normalize(vec3(.129,.689,.813)))),34.);
          #endif
        #endif
      #endif
      #ifdef COMPANY_ANDROID
        // Painted cast alloy with a dark ceramic lining. Retain the
        // warm brushed bevels along the outside of each overlapping plate.
        float paint=metal*(1.-glow);
        vec3 lamp=normalize(vec3(-.397,.813,.478));
        float lit=smoothstep(-.38,.73,dot(normal,lamp)+.14*stain);
        vec3 plates=diffuseColor.rgb*tint*(.557+.676*lit+.412*window+.209*grain);
        plates+=tint*metal*(.012+.023*lit+.068*edge)*vec3(.954,.846,.676);
        plates*=1.-.56*cavity;
        outgoingLight=mix(outgoingLight,plates,min(.81,paint*.858));
        vec3 mask=vCut-vec3(0.,8.759,1.551);
        float slit=exp2(-dot(mask*vec3(.939,6.7,1.9),mask*vec3(.939,6.7,1.9)));
        outgoingLight+=vec3(.003,.116,.127)*slit*(1.-glow);
      #endif
      #ifdef COMPANY_TITAN
        // In bind space both light wells stay attached to their moving castings.
        vec3 eye=vCut-vec3(0.,11.94,3.744);
        vec3 lens=vCut-vec3(4.778,4.444,2.086);
        float socket=exp2(-dot(lens,lens)*2.1);
        float catchLight=exp2(-dot(eye,eye)*4.4);
        float life=reactor.x;
        float core=mix(.22,1.,life);
        outgoingLight*=1.-(1.-core)*glow;
        outgoingLight+=core*glow*diffuseColor.rgb*(2.35+rim);
        outgoingLight+=vec3(.004,.386,.647)*life*(catchLight*.386+socket*(.073+reactor.y*.448));
        vec3 scorch=vCut-vec3(1.54,10.988,2.835);
        outgoingLight+=reactor.z*vec3(1.,.283,.018)*exp2(-dot(scorch,scorch)*1.49);
      #else
        outgoingLight+=glow*diffuseColor.rgb*(2.35+rim);
      #endif
      #include <opaque_fragment>`);
}
