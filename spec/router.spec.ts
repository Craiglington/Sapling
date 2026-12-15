import { Router } from "/src/router.js";
import { Component } from "/src/component.js";

fdescribe("Router", () => {
  let mockLocation: Partial<Location>;

  beforeEach(() => {
    mockLocation = {
      pathname: "/test"
    };

    Router["routers"] = [];
    Router["routes"] = undefined;
    Router["currentRoutes"] = [];

    spyOn(Component, "isInitialized").and.returnValue(true);
    spyOn(window, "addEventListener");
    spyOn(window.customElements, "define");
    spyOn(window.customElements, "get").and.returnValue(HTMLDivElement);
    spyOn(window.history, "pushState");
    spyOn(Router as any, "getWindowLocation").and.returnValue(mockLocation);
  });

  describe("isInitialized()", () => {
    it("should not be automatically initialized", () => {
      expect(Router.isInitialized()).toBeFalse();
    });

    it("should be initialized", () => {
      Router.init([]);

      expect(Router.isInitialized()).toBeTrue();
    });
  });

  describe("init()", () => {
    it("should throw if already initialized", () => {
      spyOn(Router, "isInitialized").and.returnValue(true);

      expect(() => {
        Router.init([]);
      }).toThrowError("Router initialization is already complete.");
      expect(Router.isInitialized).toHaveBeenCalledTimes(1);
    });

    it("should throw if Component initialization is not complete", () => {
      (Component.isInitialized as jasmine.Spy).and.returnValue(false);

      expect(() => {
        Router.init([]);
      }).toThrowError(
        "Complete Component initialization before Router initialization."
      );
      expect(Component.isInitialized).toHaveBeenCalledTimes(1);
    });

    it("should define the custom router element", () => {
      Router.init([]);

      expect(window.customElements.define).toHaveBeenCalledOnceWith(
        Router["ELEMENT_SELECTOR"],
        Router
      );
    });

    it("should listen to the popstate event and route when called", () => {
      spyOn(Router, "route");

      Router.init([]);

      expect(window.addEventListener).toHaveBeenCalledTimes(1);

      const mostRecentAddEventListenerCall = (
        window.addEventListener as jasmine.Spy
      ).calls.mostRecent();
      expect(mostRecentAddEventListenerCall.args[0]).toBe("popstate");

      mostRecentAddEventListenerCall.args[1]();

      expect(Router.route).toHaveBeenCalledOnceWith(
        mockLocation.pathname!,
        false
      );
    });

    it("should set the routes", () => {
      Router.init([]);

      expect(Router["routes"]).toEqual([]);
    });
  });

  describe("route()", () => {
    let oneComponentSpy: jasmine.Spy;
    let twoComponentSpy: jasmine.Spy;
    let threeComponentSpy: jasmine.Spy;

    class OneComponent {
      constructor() {
        oneComponentSpy();
      }
    }
    class TwoComponent {
      constructor() {
        twoComponentSpy();
      }
    }
    class ThreeComponent {
      constructor() {
        threeComponentSpy();
      }
    }

    let nextElementSiblingSpy: jasmine.Spy;
    let nextSiblingSpy: jasmine.Spy;
    function createMockRouter(): Router {
      return {
        get nextElementSibling() {
          nextElementSiblingSpy();
          return null;
        },
        get nextSibling() {
          nextSiblingSpy();
          return {};
        },
        parentNode: {
          insertBefore: jasmine.createSpy()
        }
      } as unknown as Router;
    }

    beforeEach(() => {
      spyOn(Router, "route").and.callThrough();

      oneComponentSpy = jasmine.createSpy("OneComponent Constructor");
      twoComponentSpy = jasmine.createSpy("TwoComponent Constructor");
      threeComponentSpy = jasmine.createSpy("ThreeComponent Constructor");

      nextElementSiblingSpy = jasmine.createSpy(
        "MockRouter nextElementSibling"
      );
      nextSiblingSpy = jasmine.createSpy("MockRouter nextSibling");

      Router.init([
        {
          path: new RegExp(/^\/home/),
          component: OneComponent as any
        },
        {
          path: new RegExp(/^\/test/),
          component: OneComponent as any,
          children: [
            {
              path: new RegExp(/^\/one/),
              component: OneComponent as any,
              children: [
                {
                  path: new RegExp(/^\/three$/),
                  component: ThreeComponent as any
                }
              ]
            }
          ]
        },

        // This route must remain last!
        {
          path: new RegExp(/^.*$/),
          redirectTo: "/home"
        }
      ]);
    });

    it("should throw if not initialized", async () => {
      Router["routes"] = undefined;

      await expectAsync(Router.route("/test")).toBeRejectedWithError(
        "The Router has not been initialized."
      );
    });

    it("should throw if the route contains an invalid character", async () => {
      await expectAsync(Router.route("/te$t")).toBeRejectedWithError(
        "Invalid route path detected. Make sure all route paths match this regex: /^(\\/(?!\\/)[a-zA-Z0-9\\-\\.\\_\\~]*)*$/."
      );
    });

    it("should throw if the route begins with two slashes", async () => {
      await expectAsync(Router.route("//test")).toBeRejected();
    });

    it("should throw if the route contains two consecutive slashes", async () => {
      await expectAsync(Router.route("/test/one//three/four")).toBeRejected();
    });

    it("should redirect to a home path for all unmatched routes", async () => {
      const mockRouter = createMockRouter();
      Router["routers"].push(mockRouter);

      await expectAsync(Router.route("/unknown")).toBeResolvedTo(true);

      expect(Router.route).toHaveBeenCalledTimes(2);
      expect(Router.route).toHaveBeenCalledWith("/unknown");
      expect(Router.route).toHaveBeenCalledWith("/home");
      expect(mockRouter.parentNode!.insertBefore).toHaveBeenCalledOnceWith(
        jasmine.any(OneComponent),
        mockRouter.nextSibling
      );
      expect(oneComponentSpy).toHaveBeenCalled();
      expect(window.history.pushState).toHaveBeenCalledOnceWith(
        {},
        "",
        "/home"
      );
    });
  });
});
