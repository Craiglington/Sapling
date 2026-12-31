import { Router } from "/src/router.js";
import { Component } from "/src/component.js";

describe("Router", () => {
  let mockLocation: Partial<Location>;

  beforeAll(() => {
    window.customElements.define(Router["ELEMENT_SELECTOR"], Router);
  });

  beforeEach(() => {
    mockLocation = {
      pathname: "/test"
    };

    Router["routers"] = [];
    Router["routes"] = undefined;
    Router["notFoundRoute"] = undefined;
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
    class TestComponent {}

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

    it("should throw if the not-found route is invalid", () => {
      expect(() => {
        Router.init([], "/te$t");
      }).toThrowError(
        "Invalid route path detected. Make sure the not-found route path matches this regex: /^(\\/(?!\\/)[a-zA-Z0-9\\-\\.\\_\\~]*)+$/."
      );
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

    it("should set the not-found route to a path", () => {
      Router.init([], "/test");

      expect(Router["notFoundRoute"]).toBe("/test");
    });

    it("should set the not-found route to a component", () => {
      Router.init([], TestComponent as any);

      expect(Router["notFoundRoute"]).toEqual(TestComponent);
    });

    it("should set the routes", () => {
      Router.init([]);

      expect(Router["routes"]).toEqual([]);
      expect(Router["notFoundRoute"]).toBeUndefined();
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

    function createMockRouter(
      nextElementSibling: Element | null = null,
      nextSibling: ChildNode | null = null
    ): Router {
      return {
        nextElementSibling: nextElementSibling,
        nextSibling: nextSibling,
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
    });

    it("should throw if not initialized", async () => {
      await expectAsync(Router.route("/test")).toBeRejectedWithError(
        "The Router has not been initialized."
      );
    });

    it("should throw if the route path contains an invalid character", async () => {
      Router.init([]);
      await expectAsync(Router.route("/te$t")).toBeRejectedWithError(
        "Invalid route path detected. Make sure all route paths match this regex: /^(\\/(?!\\/)[a-zA-Z0-9\\-\\.\\_\\~]*)+$/."
      );
    });

    it("should throw if the route path begins with two consecutive slashes", async () => {
      Router.init([]);
      await expectAsync(Router.route("//test")).toBeRejected();
    });

    it("should throw if the route path contains two consecutive slashes", async () => {
      Router.init([]);
      await expectAsync(Router.route("/test/one//three/four")).toBeRejected();
    });

    it("should throw if the route path is empty", async () => {
      Router.init([]);
      await expectAsync(Router.route("")).toBeRejected();
    });

    it("should route and insert before the router's next sibling", async () => {
      Router.init([
        {
          path: new RegExp(/^\/one/),
          component: OneComponent as any
        }
      ]);
      const mockNextSibling = document.createElement("button");
      const mockRouter = createMockRouter(null, mockNextSibling);
      Router["routers"].push(mockRouter);

      await expectAsync(Router.route("/one")).toBeResolvedTo(true);

      expect(Router.route).toHaveBeenCalledWith("/one");
      expect(mockRouter.parentNode!.insertBefore).toHaveBeenCalledOnceWith(
        jasmine.any(OneComponent),
        mockNextSibling
      );
      expect(oneComponentSpy).toHaveBeenCalled();
      expect(window.history.pushState).toHaveBeenCalledOnceWith({}, "", "/one");
    });

    it("should route and not push to history", async () => {
      Router.init([
        {
          path: new RegExp(/^\/one/),
          component: OneComponent as any
        }
      ]);
      const mockRouter = createMockRouter();
      Router["routers"].push(mockRouter);

      await expectAsync(Router.route("/one", false)).toBeResolvedTo(true);

      expect(Router.route).toHaveBeenCalledWith("/one", false);
      expect(mockRouter.parentNode!.insertBefore).toHaveBeenCalledOnceWith(
        jasmine.any(OneComponent),
        mockRouter.nextSibling
      );
      expect(oneComponentSpy).toHaveBeenCalled();
      expect(window.history.pushState).not.toHaveBeenCalled();
    });

    it("should resolve false if there are no matches", async () => {
      Router.init([
        {
          path: new RegExp(/^\/one/),
          component: OneComponent as any
        }
      ]);

      const mockRouter = createMockRouter();
      Router["routers"].push(mockRouter);

      await expectAsync(Router.route("/unknown")).toBeResolvedTo(false);

      expect(Router.route).toHaveBeenCalledTimes(1);
      expect(mockRouter.parentNode!.insertBefore).not.toHaveBeenCalled();
      expect(oneComponentSpy).not.toHaveBeenCalled();
      expect(window.history.pushState).not.toHaveBeenCalled();
    });

    it("should resolve false if there are no matches with an empty route path", async () => {
      Router.init([
        {
          path: new RegExp(/^\/one/),
          component: OneComponent as any
        }
      ]);
      const mockRouter = createMockRouter();
      Router["routers"].push(mockRouter);

      await expectAsync(Router.route("/")).toBeResolvedTo(false);

      expect(Router.route).toHaveBeenCalledTimes(1);
      expect(mockRouter.parentNode!.insertBefore).not.toHaveBeenCalled();
      expect(window.history.pushState).not.toHaveBeenCalled();
    });

    it("should resolve true if there are no components in the matched routes", async () => {
      Router.init([
        {
          path: new RegExp(/^\/test/),
          children: [
            {
              path: new RegExp(/^\/one/),
              children: []
            }
          ]
        }
      ]);
      const mockRouter = createMockRouter();
      Router["routers"].push(mockRouter);

      await expectAsync(Router.route("/test/one")).toBeResolvedTo(true);

      expect(Router.route).toHaveBeenCalledTimes(1);
      expect(mockRouter.parentNode!.insertBefore).not.toHaveBeenCalled();
      expect(window.history.pushState).toHaveBeenCalledOnceWith(
        {},
        "",
        "/test/one"
      );
    });

    it("should not remove the next element sibling if it is a router element", async () => {
      Router.init([
        {
          path: new RegExp(/^\/one/),
          component: OneComponent as any
        }
      ]);

      const mockNextElementSibling = jasmine.createSpyObj(
        "HTMLButtonElement",
        ["remove"],
        { localName: Router["ELEMENT_SELECTOR"] }
      );

      const mockRouter = createMockRouter(mockNextElementSibling);
      Router["routers"].push(mockRouter);

      await expectAsync(Router.route("/one")).toBeResolvedTo(true);

      expect(mockNextElementSibling.remove).not.toHaveBeenCalled();
    });

    it("should not remove the next element sibling if it is not a custom element", async () => {
      Router.init([
        {
          path: new RegExp(/^\/one/),
          component: OneComponent as any
        }
      ]);

      (window.customElements.get as jasmine.Spy).and.returnValue(undefined);
      const mockNextElementSibling = jasmine.createSpyObj(
        "HTMLButtonElement",
        ["remove"],
        { localName: "test-button" }
      );

      const mockRouter = createMockRouter(mockNextElementSibling);
      Router["routers"].push(mockRouter);

      await expectAsync(Router.route("/one")).toBeResolvedTo(true);

      expect(mockNextElementSibling.remove).not.toHaveBeenCalled();
    });

    it("should remove the next element sibling", async () => {
      Router.init([
        {
          path: new RegExp(/^\/one/),
          component: OneComponent as any
        }
      ]);

      const mockNextElementSibling = jasmine.createSpyObj(
        "HTMLButtonElement",
        ["remove"],
        { localName: "test-button" }
      );

      const mockRouter = createMockRouter(mockNextElementSibling);
      Router["routers"].push(mockRouter);

      await expectAsync(Router.route("/one")).toBeResolvedTo(true);

      expect(mockNextElementSibling.remove).toHaveBeenCalled();
    });

    it("should redirect when a guard fails with a new route", async () => {
      Router.init([
        {
          path: new RegExp(/^\/test/),
          children: [
            {
              path: new RegExp(/^\/one/),
              component: OneComponent as any,
              guard: () => "/test/two"
            },
            {
              path: new RegExp(/^\/two/),
              component: TwoComponent as any
            }
          ]
        }
      ]);

      const mockRouter = createMockRouter();
      Router["routers"].push(mockRouter);

      await expectAsync(Router.route("/test/one")).toBeResolvedTo(true);

      expect(Router.route).toHaveBeenCalledTimes(2);
      expect(Router.route).toHaveBeenCalledWith("/test/one");
      expect(Router.route).toHaveBeenCalledWith("/test/two");
      expect(mockRouter.parentNode!.insertBefore).toHaveBeenCalledOnceWith(
        jasmine.any(TwoComponent),
        mockRouter.nextSibling
      );
      expect(oneComponentSpy).not.toHaveBeenCalled();
      expect(twoComponentSpy).toHaveBeenCalled();
      expect(window.history.pushState).toHaveBeenCalledOnceWith(
        {},
        "",
        "/test/two"
      );
    });

    it("should continue with the next match when a guard fails", async () => {
      Router.init([
        {
          path: new RegExp(/^\/test/),
          children: [
            {
              path: new RegExp(/^\/one/),
              component: OneComponent as any,
              guard: () => false
            },
            {
              path: new RegExp(/^\/one/),
              component: TwoComponent as any
            }
          ]
        }
      ]);

      const mockRouter = createMockRouter();
      Router["routers"].push(mockRouter);

      await expectAsync(Router.route("/test/one")).toBeResolvedTo(true);

      expect(Router.route).toHaveBeenCalledTimes(1);
      expect(Router.route).toHaveBeenCalledWith("/test/one");
      expect(mockRouter.parentNode!.insertBefore).toHaveBeenCalledOnceWith(
        jasmine.any(TwoComponent),
        mockRouter.nextSibling
      );
      expect(oneComponentSpy).not.toHaveBeenCalled();
      expect(twoComponentSpy).toHaveBeenCalled();
      expect(window.history.pushState).toHaveBeenCalledOnceWith(
        {},
        "",
        "/test/one"
      );
    });

    it("should route when a guard passes", async () => {
      Router.init([
        {
          path: new RegExp(/^\/one/),
          component: OneComponent as any,
          guard: () => true
        }
      ]);

      const mockRouter = createMockRouter();
      Router["routers"].push(mockRouter);

      await expectAsync(Router.route("/one")).toBeResolvedTo(true);

      expect(Router.route).toHaveBeenCalledTimes(1);
      expect(mockRouter.parentNode!.insertBefore).toHaveBeenCalledOnceWith(
        jasmine.any(OneComponent),
        mockRouter.nextSibling
      );
      expect(oneComponentSpy).toHaveBeenCalled();
      expect(window.history.pushState).toHaveBeenCalledOnceWith({}, "", "/one");
    });

    it("should redirect when a route contains a redirect", async () => {
      Router.init([
        {
          path: new RegExp(/^\/one/),
          redirectTo: "/two"
        },
        {
          path: new RegExp(/^\/two/),
          component: TwoComponent as any
        }
      ]);

      const mockRouter = createMockRouter();
      Router["routers"].push(mockRouter);

      await expectAsync(Router.route("/one")).toBeResolvedTo(true);

      expect(Router.route).toHaveBeenCalledTimes(2);
      expect(Router.route).toHaveBeenCalledWith("/one");
      expect(Router.route).toHaveBeenCalledWith("/two");
      expect(mockRouter.parentNode!.insertBefore).toHaveBeenCalledOnceWith(
        jasmine.any(TwoComponent),
        mockRouter.nextSibling
      );
      expect(oneComponentSpy).not.toHaveBeenCalled();
      expect(twoComponentSpy).toHaveBeenCalled();
      expect(window.history.pushState).toHaveBeenCalledOnceWith({}, "", "/two");
    });

    it("should route to a child route", async () => {
      Router.init([
        {
          path: new RegExp(/^\/test/),
          children: [
            {
              path: new RegExp(/^\/one/),
              component: OneComponent as any
            },
            {
              path: new RegExp(/^\/two/),
              component: TwoComponent as any
            }
          ]
        }
      ]);
      const mockRouter = createMockRouter();
      Router["routers"].push(mockRouter);

      await expectAsync(Router.route("/test/one")).toBeResolvedTo(true);

      expect(Router.route).toHaveBeenCalledTimes(1);
      expect(mockRouter.parentNode!.insertBefore).toHaveBeenCalledOnceWith(
        jasmine.any(OneComponent),
        mockRouter.nextSibling
      );
      expect(oneComponentSpy).toHaveBeenCalled();
      expect(window.history.pushState).toHaveBeenCalledOnceWith(
        {},
        "",
        "/test/one"
      );
    });

    it("should route to the not-found path", async () => {
      Router.init(
        [
          {
            path: new RegExp(/^\/one/),
            component: OneComponent as any
          },
          {
            path: new RegExp(/^\/two/),
            component: TwoComponent as any
          }
        ],
        "/one"
      );
      const mockRouter = createMockRouter();
      Router["routers"].push(mockRouter);

      await expectAsync(Router.route("/unknown")).toBeResolvedTo(true);

      expect(Router.route).toHaveBeenCalledTimes(2);
      expect(Router.route).toHaveBeenCalledWith("/unknown");
      expect(Router.route).toHaveBeenCalledWith("/one");
      expect(mockRouter.parentNode!.insertBefore).toHaveBeenCalledOnceWith(
        jasmine.any(OneComponent),
        mockRouter.nextSibling
      );
      expect(oneComponentSpy).toHaveBeenCalled();
      expect(window.history.pushState).toHaveBeenCalledOnceWith({}, "", "/one");
    });

    it("should insert the not-found component but not route", async () => {
      Router.init(
        [
          {
            path: new RegExp(/^\/one/),
            component: OneComponent as any
          },
          {
            path: new RegExp(/^\/two/),
            component: TwoComponent as any
          }
        ],
        ThreeComponent as any
      );
      const mockRouter = createMockRouter();
      Router["routers"].push(mockRouter);

      await expectAsync(Router.route("/unknown")).toBeResolvedTo(false);

      expect(Router.route).toHaveBeenCalledTimes(1);
      expect(mockRouter.parentNode!.insertBefore).toHaveBeenCalledOnceWith(
        jasmine.any(ThreeComponent),
        mockRouter.nextSibling
      );
      expect(threeComponentSpy).toHaveBeenCalled();
      expect(window.history.pushState).not.toHaveBeenCalled();
    });

    it("should route after already routing once", async () => {
      Router.init([
        {
          path: new RegExp(/^\/one/),
          component: OneComponent as any
        },
        {
          path: new RegExp(/^\/two/),
          component: TwoComponent as any
        }
      ]);
      const mockRouter = createMockRouter();
      Router["routers"].push(mockRouter);

      await expectAsync(Router.route("/one")).toBeResolvedTo(true);
      await expectAsync(Router.route("/two")).toBeResolvedTo(true);

      expect(Router.route).toHaveBeenCalledTimes(2);
      expect(Router.route).toHaveBeenCalledWith("/one");
      expect(Router.route).toHaveBeenCalledWith("/two");
      expect(mockRouter.parentNode!.insertBefore).toHaveBeenCalledTimes(2);
      expect(oneComponentSpy).toHaveBeenCalled();
      expect(twoComponentSpy).toHaveBeenCalled();
      expect(window.history.pushState).toHaveBeenCalledTimes(2);
    });
  });

  describe("connectedCallback()", () => {
    function createMockRouter(rootNode: Node): Router {
      const mockRouter = new Router();
      spyOn(mockRouter, "getRootNode").and.returnValue(rootNode);
      return mockRouter;
    }

    class OneComponent {}

    beforeEach(() => {
      spyOn(console, "error");
      spyOn(Router as any, "insert");
      spyOn(Router, "route");
    });

    it("should allow one router directly under the document and route with the current window location", async () => {
      const mockRouterOne = createMockRouter(window.document);

      await expectAsync(mockRouterOne.connectedCallback()).toBeResolved();
      expect(console.error).not.toHaveBeenCalled();
      expect(Router["routers"].length).toBe(1);
      expect(Router["routers"][0]).toEqual(mockRouterOne);
      expect(Router["getWindowLocation"]).toHaveBeenCalled();
      expect(Router["insert"]).not.toHaveBeenCalled();
      expect(Router.route).toHaveBeenCalledOnceWith("/test");
    });

    it("should log an error when a second router is added directly within the document", async () => {
      const mockRouterOne = createMockRouter(window.document);
      const mockRouterTwo = createMockRouter(window.document);
      Router["routers"].push(mockRouterOne);

      await expectAsync(mockRouterTwo.connectedCallback()).toBeResolved();
      expect(console.error).toHaveBeenCalledOnceWith(
        "Invalid router location detected. Only one router can exist directly inside another router."
      );
    });

    it("should log an error when a router has a root node that is not a shadow root", async () => {
      const mockRouterOne = createMockRouter(window.document);
      const mockRouterTwo = createMockRouter(document.createElement("button"));
      Router["routers"].push(mockRouterOne);

      await expectAsync(mockRouterTwo.connectedCallback()).toBeResolved();
      expect(console.error).toHaveBeenCalledOnceWith(
        "Invalid router location detected. Only one router can exist directly inside another router."
      );
    });

    it("should log an error when a router has two child routers", async () => {
      const mockRouterOne = createMockRouter(window.document);
      const mockRootNode = {
        host: {
          previousElementSibling: mockRouterOne
        }
      } as unknown as ShadowRoot;
      Object.setPrototypeOf(mockRootNode, ShadowRoot.prototype);
      const mockRouterTwo = createMockRouter(mockRootNode);
      const mockRouterThree = createMockRouter(mockRootNode);

      await expectAsync(mockRouterOne.connectedCallback()).toBeResolved();
      expect(console.error).not.toHaveBeenCalled();
      await expectAsync(mockRouterTwo.connectedCallback()).toBeResolved();
      expect(console.error).not.toHaveBeenCalled();
      await expectAsync(mockRouterThree.connectedCallback()).toBeResolved();

      expect(console.error).toHaveBeenCalledOnceWith(
        "Invalid router location detected. Only one router can exist directly inside another router."
      );
    });

    it("should add a second router", async () => {
      const mockRouterOne = createMockRouter(window.document);
      const mockRootNode = {
        host: {
          previousElementSibling: mockRouterOne
        }
      } as unknown as ShadowRoot;
      Object.setPrototypeOf(mockRootNode, ShadowRoot.prototype);
      const mockRouterTwo = createMockRouter(mockRootNode);

      await expectAsync(mockRouterOne.connectedCallback()).toBeResolved();
      await expectAsync(mockRouterTwo.connectedCallback()).toBeResolved();
      expect(console.error).not.toHaveBeenCalled();
      expect(Router["routers"].length).toBe(2);
      expect(Router["routers"][0]).toEqual(mockRouterOne);
      expect(Router["routers"][1]).toEqual(mockRouterTwo);
      expect(Router["getWindowLocation"]).toHaveBeenCalledTimes(2);
      expect(Router["insert"]).not.toHaveBeenCalled();
      expect(Router.route).toHaveBeenCalledTimes(2);
    });

    it("should insert a component instead of routing", async () => {
      Router["currentRoutes"].push({
        path: new RegExp(/^\/test/),
        component: OneComponent as any
      });
      const mockRouterOne = createMockRouter(window.document);

      await expectAsync(mockRouterOne.connectedCallback()).toBeResolved();
      expect(console.error).not.toHaveBeenCalled();
      expect(Router["routers"].length).toBe(1);
      expect(Router["routers"][0]).toEqual(mockRouterOne);
      expect(Router["getWindowLocation"]).not.toHaveBeenCalled();
      expect(Router["insert"]).toHaveBeenCalledOnceWith(
        mockRouterOne,
        OneComponent
      );
      expect(Router.route).not.toHaveBeenCalled();
    });
  });

  describe("disconnectedCallback()", () => {
    it("should remove a router", async () => {
      const mockRouter = new Router();
      Router["routers"].push(mockRouter);

      await expectAsync(mockRouter.disconnectedCallback()).toBeResolved();

      expect(Router["routers"].length).toBe(0);
    });

    it("should not remove a router that was not added", async () => {
      const mockRouterOne = new Router();
      const mockRouterTwo = new Router();
      Router["routers"].push(mockRouterOne);

      await expectAsync(mockRouterTwo.disconnectedCallback()).toBeResolved();

      expect(Router["routers"].length).toBe(1);
      expect(Router["routers"][0]).toBe(mockRouterOne);
    });
  });
});
