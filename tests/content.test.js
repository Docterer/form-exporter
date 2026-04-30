describe("content script", () => {
  test("does not auto-inject visible table export buttons", () => {
    jest.isolateModules(() => {
      const addListener = jest.fn();
      global.chrome = {
        runtime: {
          onMessage: { addListener },
          sendMessage: jest.fn(),
        },
      };
      self.TableButtonInjector = { install: jest.fn() };
      self.TableSelectionOverlay = { install: jest.fn() };

      require("../src/content.js");

      expect(self.TableButtonInjector.install).not.toHaveBeenCalled();
      expect(self.TableSelectionOverlay.install).toHaveBeenCalledWith(document);
      expect(addListener).toHaveBeenCalledTimes(1);
    });
  });
});
