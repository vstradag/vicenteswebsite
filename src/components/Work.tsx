import "./styles/Work.css";
import { MdArrowOutward } from "react-icons/md";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useEffect } from "react";
import { config } from "../config";

gsap.registerPlugin(ScrollTrigger);

const Work = () => {
  useEffect(() => {
    // Disable pinning on mobile to allow scrolling
    if (window.innerWidth <= 768) return;

    let translateX: number = 0;

    function setTranslateX() {
      const box = document.getElementsByClassName("work-box");
      if (box.length === 0) return;
      const rectLeft = document
        .querySelector(".work-container")!
        .getBoundingClientRect().left;
      const rect = box[0].getBoundingClientRect();
      const parentWidth = box[0].parentElement!.getBoundingClientRect().width;
      const padding: number =
        parseInt(window.getComputedStyle(box[0]).padding) / 2;
      translateX = rect.width * box.length - (rectLeft + parentWidth) + padding;
    }

    setTranslateX();

    const timeline = gsap.timeline({
      scrollTrigger: {
        trigger: ".work-section",
        start: "top top",
        end: `+=${translateX}`,
        scrub: 1,
        pin: true,
        pinSpacing: true,
        anticipatePin: 1,
        id: "work",
        invalidateOnRefresh: true,
      },
    });

    timeline.to(".work-flex", {
      x: -translateX,
      ease: "none",
    });

    // Refresh ScrollTrigger after layout settles
    ScrollTrigger.refresh();

    // Clean up
    return () => {
      timeline.kill();
      ScrollTrigger.getById("work")?.kill();
    };
  }, []);
  return (
    <div className="work-section" id="work">
      <div className="work-container section-container">
        <h2>
          My <span>Work</span>
        </h2>
        <div className="work-flex">
          {config.projects.slice(0, 5).map((project) => {
            const proj = project as { url?: string; results?: string; year?: number };
            return (
            <div className="work-box" key={project.id}>
              <div className="work-info">
                <div className="work-title">
                  <h3>{proj.year ?? ""}</h3>

                  <div>
                    {proj.url ? (
                      <a href={proj.url} target="_blank" rel="noopener noreferrer" className="work-title-link" data-cursor="disable">
                        <h4>{project.title}</h4>
                      </a>
                    ) : (
                      <h4>{project.title}</h4>
                    )}
                    <p>{project.category}</p>
                  </div>
                </div>
                <h4>Overview</h4>
                <p>{project.description}</p>
                <h4>Key finding</h4>
                <p>{proj.results ?? project.technologies}</p>
              </div>
              {proj.url ? (
                <a className="work-paper" href={proj.url} target="_blank" rel="noopener noreferrer" data-cursor="disable">
                  <span className="work-paper-journal">{project.technologies}</span>
                  <span className="work-paper-cta">
                    Read the paper <MdArrowOutward aria-hidden="true" />
                  </span>
                </a>
              ) : (
                <div className="work-paper">
                  <span className="work-paper-journal">{project.technologies}</span>
                </div>
              )}
            </div>
          );
          })}
          {/* See All Works Button */}
          <div className="work-box work-box-cta">
            <div className="see-all-works">
              <h3>Want to see more?</h3>
              <p>Explore all of my publications on Google Scholar</p>
              <a href={config.scholar.url} target="_blank" rel="noopener noreferrer" className="see-all-btn" data-cursor="disable">
                See All Works →
              </a>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Work;
