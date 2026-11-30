import { PropsWithChildren, useEffect } from "react";
import About from "./About";
import ChatWidget from "./ChatWidget";
import Contact from "./Contact";
import Cursor from "./Cursor";
import Landing from "./Landing";
import Navbar from "./Navbar";
import SocialIcons from "./SocialIcons";
import WhatIDo from "./WhatIDo";
import GazeLab from "./GazeLab";
import EyeTrackingExplainer from "./EyeTrackingExplainer";
import Work from "./Work";
import setSplitText from "./utils/splitText";
import { initialFX } from "./utils/initialFX";

const MainContainer = ({ children }: PropsWithChildren) => {
  useEffect(() => {
    initialFX();
  }, []);

  useEffect(() => {
    const resizeHandler = () => setSplitText();
    resizeHandler();
    window.addEventListener("resize", resizeHandler);
    return () => window.removeEventListener("resize", resizeHandler);
  }, []);

  return (
    <div className="container-main">
      <Cursor />
      <Navbar />
      <SocialIcons />
      <div className="container-main">
        <Landing>
          {children}
        </Landing>
        <About />
        <WhatIDo />
        <GazeLab />
        <Work />
        <Contact />
      </div>
      <EyeTrackingExplainer />
      <ChatWidget />
    </div>
  );
};

export default MainContainer;
