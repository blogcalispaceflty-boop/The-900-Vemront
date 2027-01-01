import{r as e}from"./rolldown-runtime-QTnfLwEv.js";import{i as t,l as n,n as r}from"./app-D1XtaUC5.js";import{n as i,t as a}from"./MenuOverlay-BFgiNPm9.js";import{n as o}from"./MarqueeBanner-C9Nlv2HQ.js";import{t as s}from"./mail-_Gn_caTS.js";import{t as c}from"./phone-DsoM0Y9L.js";import{t as l}from"./config-DbuRvklH.js";import{t as u}from"./RotatingBadge-hbcdafBY.js";var d=e(n(),1),f=r(),p=()=>{let[e,n]=(0,d.useState)(!1),[r,p]=(0,d.useState)(!1),[m,h]=(0,d.useState)({x:0,y:0}),g=(0,d.useRef)(null),_=()=>n(!e),v=()=>n(!1);return(0,d.useEffect)(()=>{let e=()=>{p(window.scrollY>30)};return window.addEventListener(`scroll`,e,{passive:!0}),e(),()=>{window.removeEventListener(`scroll`,e)}},[]),(0,d.useEffect)(()=>{let e=e=>{if(g.current){let t=g.current.getBoundingClientRect(),n=t.left+t.width/2,r=t.top+t.height/2;h({x:(e.clientX-n)*.01,y:(e.clientY-r)*.01})}},t=()=>{h({x:0,y:0})},n=g.current;return n&&(n.addEventListener(`mousemove`,e),n.addEventListener(`mouseleave`,t)),()=>{n&&(n.removeEventListener(`mousemove`,e),n.removeEventListener(`mouseleave`,t))}},[]),(0,d.useEffect)(()=>{let t=t=>{t.key===`Escape`&&e&&v()};return document.addEventListener(`keydown`,t),()=>{document.removeEventListener(`keydown`,t)}},[e]),(0,f.jsxs)(f.Fragment,{children:[(0,f.jsx)(`style`,{children:`
        .parallax {
          background-attachment: fixed;
          background-size: cover;
          background-position: center;
        }

        @media (max-width: 768px) {
          .parallax {
            background-attachment: scroll;
          }
        }

        ::-webkit-scrollbar {
          width: 6px;
          background: #0b0f19;
        }

        ::-webkit-scrollbar-thumb {
          background: #c77950;
          border-radius: 12px;
        }
      `}),(0,f.jsx)(`a`,{href:`#main-content`,className:`skip-to-content-link`,children:`Skip to main content`}),(0,f.jsxs)(`div`,{className:`fixed top-0 left-0 w-full z-[100] flex flex-col pointer-events-auto`,children:[(0,f.jsx)(o,{}),(0,f.jsxs)(`header`,{ref:g,role:`banner`,"aria-label":`Site Header`,className:`\r
            relative w-full h-[48px] md:h-[62px]\r
            flex items-center\r
            px-0 pr-2 sm:pr-[18px] md:pr-[45px]\r
            border-b border-[#c77950]\r
            transition-all duration-300\r
            bg-white/95 backdrop-blur-[20px] shadow-[0_4px_25px_rgba(30,35,60,0.08)]\r
          `,children:[(0,f.jsxs)(`div`,{className:`\r
            relative h-[64px] sm:h-[72px] md:h-[80px] mt-0\r
            z-[110]\r
            flex-shrink-0\r
            drop-shadow-[0_10px_22px_rgba(0,0,0,0.3)]\r
          `,children:[(0,f.jsx)(`div`,{className:`\r
              absolute top-0 left-[-35px]\r
              w-[calc(100%+35px)] sm:w-[calc(100%+45px)]\r
              h-full\r
              bg-gradient-to-r from-[#c77950] to-[#b3633b]\r
              border-r border-[#c77950]\r
              border-b border-[#c77950]\r
              shadow-[inset_0_1px_0_rgba(255,255,255,0.35),0_4px_15px_rgba(199,121,80,0.35)]\r
              rounded-br-[10px]\r
            `,style:{transform:`skewX(-28deg)`,transformOrigin:`top left`}}),(0,f.jsx)(t,{href:`/`,className:`\r
              relative z-[2]\r
              h-full\r
              flex items-center\r
              px-[22px] sm:px-[32px] md:px-[45px]\r
              pr-[50px] sm:pr-[68px] md:pr-[80px]\r
              transition-transform duration-300\r
              hover:scale-[1.02]\r
            `,title:`THE 900 Home`,children:(0,f.jsx)(`img`,{src:`${l.HOME_URL}img/the900_logo-black.svg`,alt:`THE 900 Logo`,className:`\r
                h-[34px] sm:h-[42px] md:h-[54px]\r
                w-auto\r
                object-contain\r
                brightness-0 invert mt-[-2px] md:mt-0\r
                drop-shadow-[0_2px_8px_rgba(0,0,0,0.6)]\r
              `})})]}),(0,f.jsxs)(`div`,{className:`flex items-center flex-1 min-w-0`,children:[(0,f.jsxs)(`div`,{className:`\r
              hidden lg:flex\r
              items-center\r
              gap-5\r
              ml-2\r
              xl:ml-4\r
              flex-shrink-0\r
            `,children:[(0,f.jsxs)(`a`,{href:`tel:${l.Phone}`,className:`\r
                group\r
                flex items-center\r
                gap-2\r
                whitespace-nowrap\r
              `,"aria-label":`Call ${l.Phone}`,children:[(0,f.jsx)(`span`,{className:`\r
                  flex items-center justify-center\r
                  w-7 h-7\r
                  rounded-full\r
                  transition-all duration-300\r
                  border border-[#d6d8e5] bg-white text-[#c77950] shadow-sm group-hover:bg-[#c77950] group-hover:text-white\r
                `,children:(0,f.jsx)(c,{size:13,strokeWidth:1.8})}),(0,f.jsx)(`span`,{className:`\r
                  text-[13.5px] sm:text-sm\r
                  font-extrabold\r
                  tracking-wide\r
                  transition-colors duration-300\r
                  text-[#1a1f2c] group-hover:text-[#c77950]\r
                `,children:l.Phone})]}),(0,f.jsx)(`div`,{className:`h-5 w-px transition-colors duration-300 bg-[#d6d8e5]`}),(0,f.jsxs)(`a`,{href:`mailto:${l.email}`,className:`\r
                group\r
                flex items-center\r
                gap-2\r
                whitespace-nowrap\r
              `,"aria-label":`Email ${l.email}`,children:[(0,f.jsx)(`span`,{className:`\r
                  flex items-center justify-center\r
                  w-7 h-7\r
                  rounded-full\r
                  transition-all duration-300\r
                  border border-[#d6d8e5] bg-white text-[#c77950] shadow-sm group-hover:bg-[#c77950] group-hover:text-white\r
                `,children:(0,f.jsx)(s,{size:13,strokeWidth:1.8})}),(0,f.jsx)(`span`,{className:`\r
                  text-[13.5px] sm:text-sm\r
                  font-bold\r
                  tracking-wide\r
                  transition-colors duration-300\r
                  text-[#1a1f2c] group-hover:text-[#c77950]\r
                `,children:l.email})]})]}),(0,f.jsx)(`div`,{className:`flex-1 min-w-0`}),(0,f.jsx)(`div`,{className:`flex-shrink-0`,children:(0,f.jsx)(i,{onMenuToggle:_,isMenuOpen:e,isScrolled:!0})})]})]})]}),(0,f.jsx)(a,{isOpen:e,onClose:v}),(0,f.jsx)(u,{})]})};export{p as t};