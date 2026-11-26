/*
 * Wire
 * Copyright (C) 2022 Wire Swiss GmbH
 *
 * This program is free software: you can redistribute it and/or modify
 * it under the terms of the GNU General Public License as published by
 * the Free Software Foundation, either version 3 of the License, or
 * (at your option) any later version.
 *
 * This program is distributed in the hope that it will be useful,
 * but WITHOUT ANY WARRANTY; without even the implied warranty of
 * MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE. See the
 * GNU General Public License for more details.
 *
 * You should have received a copy of the GNU General Public License
 * along with this program. If not, see http://www.gnu.org/licenses/.
 *
 */

import {fireEvent, render, waitFor} from '@testing-library/react';

import userEvent from '@testing-library/user-event';
import {amplify} from 'amplify';

import {giphySearchReworkFeatureToggleName} from '../../featureToggles/startupFeatureToggleNames';
import {GiphyRepository} from '../../repositories/extension/giphyRepository';
import {withThemeAndRootContext} from '../../auth/util/test/testUtil';
import {translateForTest} from '../../util/test/translateForTest';
import {
  createExecutingFireAndForgetInvokerForTest,
  createRootContextValueForTest,
  createRootProviderWrapperForTest,
} from '../../page/testSupport/rootContextTestSupport';
import {WebAppEvents} from '../../webAppEvents';

import {Giphy, GiphyState} from '.';

const inputValue = 'Yammy yammy';
type GetDefaultPropsResult = {giphyRepository: GiphyRepository; inputValue: string; onClose: jest.Mock<any, any, any>};
const getDefaultProps = (): GetDefaultPropsResult => {
  return {
    giphyRepository: {
      getGifs: jest.fn().mockResolvedValue([]),
      getTrendingGifs: jest.fn().mockResolvedValue([]),
      resetOffset: jest.fn(),
    } as unknown as GiphyRepository,
    inputValue,
    onClose: jest.fn(),
  };
};

const closeButtonId = 'do-close-giphy-modal';
const rootProviderWrapper = createRootProviderWrapperForTest(
  createRootContextValueForTest({
    fireAndForgetInvoker: createExecutingFireAndForgetInvokerForTest(),
    translate: translateForTest,
  }),
);
const rootProviderWrapperWithSearchReworkEnabled = createRootProviderWrapperForTest(
  createRootContextValueForTest({
    fireAndForgetInvoker: createExecutingFireAndForgetInvokerForTest(),
    translate: translateForTest,
    isFeatureToggleEnabled: featureToggleName => {
      return featureToggleName === giphySearchReworkFeatureToggleName;
    },
  }),
);

describe('Giphy', () => {
  it('rendered modal', async () => {
    const {getByText, getByTestId} = render(
      withThemeAndRootContext(
        <Giphy {...getDefaultProps()} defaultGiphyState={GiphyState.RESULT} />,
        rootProviderWrapper,
      ),
    );
    await waitFor(() => {
      return getByTestId(closeButtonId);
    });
    expect(getByText(inputValue)).not.toBeNull();
  });

  it('closes giphy modal', async () => {
    const {getByTestId} = render(withThemeAndRootContext(<Giphy {...getDefaultProps()} />, rootProviderWrapper));
    await waitFor(() => {
      return getByTestId(closeButtonId);
    });
    const closeButton = getByTestId(closeButtonId);

    expect(closeButton).not.toBeNull();
    fireEvent.click(closeButton);
  });

  it('shows a message and disables GIF actions when a search returns no results', async () => {
    const props = {...getDefaultProps(), inputValue: 'int aa'};
    const {findByText, getByRole} = render(withThemeAndRootContext(<Giphy {...props} />, rootProviderWrapper));

    expect(await findByText('extensionsGiphyNoGifs')).toBeVisible();
    expect(props.giphyRepository.getGifs).toHaveBeenCalledWith('int aa');
    expect(getByRole('button', {name: 'accessibility.giphyModal.tryAnother'})).toBeDisabled();
    expect(getByRole('button', {name: 'accessibility.giphyModal.sendGif'})).toBeDisabled();
    expect(getByRole('button', {name: 'accessibility.giphyModal.close'})).toBeEnabled();
  });

  it('shows a message in the error state', async () => {
    const {getByText, getByTestId} = render(
      withThemeAndRootContext(
        <Giphy {...getDefaultProps()} defaultGiphyState={GiphyState.ERROR} />,
        rootProviderWrapper,
      ),
    );

    await waitFor(() => {
      return getByTestId(closeButtonId);
    });
    expect(getByText('extensionsGiphyNoGifs')).not.toBeNull();
  });

  describe('with the giphy-search-rework toggle enabled', () => {
    it('renders an editable, pre-filled search box instead of the read-only query label', async () => {
      const {getByDisplayValue, getByTestId} = render(
        withThemeAndRootContext(
          <Giphy {...getDefaultProps()} defaultGiphyState={GiphyState.RESULT} />,
          rootProviderWrapperWithSearchReworkEnabled,
        ),
      );
      await waitFor(() => {
        return getByTestId(closeButtonId);
      });
      expect(getByDisplayValue(inputValue)).not.toBeNull();
    });

    it('shows a random default GIF, already sendable, when opened without input text', async () => {
      const gif = {animated: 'trending.gif', static: 'trending.png', title: 'trending', url: 'trending-url'};
      const props = {
        ...getDefaultProps(),
        inputValue: '',
        giphyRepository: {
          getGifs: jest.fn().mockResolvedValue([]),
          getTrendingGifs: jest.fn().mockResolvedValue([gif]),
          resetOffset: jest.fn(),
        } as unknown as GiphyRepository,
      };
      const {getByDisplayValue, getByRole} = render(
        withThemeAndRootContext(<Giphy {...props} />, rootProviderWrapperWithSearchReworkEnabled),
      );

      expect(getByDisplayValue('')).not.toBeNull();

      await waitFor(() => {
        return expect(getByRole('button', {name: 'accessibility.giphyModal.sendGif'})).toBeEnabled();
      });
      expect(props.giphyRepository.getGifs).not.toHaveBeenCalled();
      expect(getByRole('button', {name: 'accessibility.giphyModal.showGifs'})).not.toBeNull();
    });

    it('shows a random grid of GIFs when the grid icon is clicked with nothing typed', async () => {
      const gifA = {animated: 'a.gif', static: 'a.png', title: 'gif a', url: 'url-a'};
      const gifB = {animated: 'b.gif', static: 'b.png', title: 'gif b', url: 'url-b'};
      const props = {
        ...getDefaultProps(),
        inputValue: '',
        giphyRepository: {
          getGifs: jest.fn().mockResolvedValue([]),
          getTrendingGifs: jest.fn().mockResolvedValue([gifA, gifB]),
          resetOffset: jest.fn(),
        } as unknown as GiphyRepository,
      };
      const {getByRole, getAllByRole} = render(
        withThemeAndRootContext(<Giphy {...props} />, rootProviderWrapperWithSearchReworkEnabled),
      );

      await waitFor(() => {
        return expect(getByRole('button', {name: 'accessibility.giphyModal.showGifs'})).not.toBeNull();
      });

      fireEvent.click(getByRole('button', {name: 'accessibility.giphyModal.showGifs'}));

      await waitFor(() => {
        return expect(getAllByRole('button', {name: 'accessibility.giphyModal.selectGif'})).toHaveLength(2);
      });
    });

    it('re-searches with the edited term when the search box is submitted', async () => {
      const props = getDefaultProps();
      const {getByDisplayValue} = render(
        withThemeAndRootContext(<Giphy {...props} />, rootProviderWrapperWithSearchReworkEnabled),
      );

      await waitFor(() => {
        return expect(props.giphyRepository.getGifs).toHaveBeenCalledWith(inputValue);
      });

      const searchInput = getByDisplayValue(inputValue);
      fireEvent.change(searchInput, {target: {value: 'new search term'}});
      fireEvent.submit(searchInput.closest('form') as HTMLFormElement);

      await waitFor(() => {
        return expect(props.giphyRepository.getGifs).toHaveBeenCalledWith('new search term');
      });
    });

    it('searches automatically a short while after typing, without pressing Enter', async () => {
      jest.useFakeTimers({advanceTimers: true});
      try {
        const props = getDefaultProps();
        const {getByDisplayValue} = render(
          withThemeAndRootContext(<Giphy {...props} />, rootProviderWrapperWithSearchReworkEnabled),
        );

        await waitFor(() => {
          return expect(props.giphyRepository.getGifs).toHaveBeenCalledWith(inputValue);
        });

        const searchInput = getByDisplayValue(inputValue);
        fireEvent.change(searchInput, {target: {value: 'typed without enter'}});

        // no explicit submit (no Enter, no icon click)
        expect(props.giphyRepository.getGifs).not.toHaveBeenCalledWith('typed without enter');

        await waitFor(() => {
          return expect(props.giphyRepository.getGifs).toHaveBeenCalledWith('typed without enter');
        });
      } finally {
        jest.useRealTimers();
      }
    });

    it('ignores an empty or whitespace-only search submission', async () => {
      const props = getDefaultProps();
      const {getByDisplayValue} = render(
        withThemeAndRootContext(<Giphy {...props} />, rootProviderWrapperWithSearchReworkEnabled),
      );

      await waitFor(() => {
        return expect(props.giphyRepository.getGifs).toHaveBeenCalledWith(inputValue);
      });
      (props.giphyRepository.getGifs as jest.Mock).mockClear();

      const searchInput = getByDisplayValue(inputValue);
      await userEvent.clear(searchInput);
      fireEvent.submit(searchInput.closest('form') as HTMLFormElement);

      expect(props.giphyRepository.getGifs).not.toHaveBeenCalled();
    });

    it('shows a default GIF instead of a dead end when the search box is cleared', async () => {
      const searchGif = {animated: 'animated.gif', static: 'static.png', title: 'cat', url: 'cat-url'};
      const defaultGif = {animated: 'trending.gif', static: 'trending.png', title: 'trending', url: 'trending-url'};
      const props = {
        ...getDefaultProps(),
        giphyRepository: {
          getGifs: jest.fn().mockResolvedValue([searchGif]),
          getTrendingGifs: jest.fn().mockResolvedValue([defaultGif]),
          resetOffset: jest.fn(),
        } as unknown as GiphyRepository,
      };
      const {getByDisplayValue, getByRole} = render(
        withThemeAndRootContext(<Giphy {...props} />, rootProviderWrapperWithSearchReworkEnabled),
      );

      await waitFor(() => {
        return expect(getByRole('button', {name: 'accessibility.giphyModal.sendGif'})).toBeEnabled();
      });

      const searchInput = getByDisplayValue(inputValue);
      await userEvent.clear(searchInput);

      await waitFor(() => {
        return expect(props.giphyRepository.getTrendingGifs).toHaveBeenCalled();
      });
      expect(getByRole('button', {name: 'accessibility.giphyModal.sendGif'})).toBeEnabled();
    });

    it('shows a grid of selectable GIFs when a search returns multiple results', async () => {
      const gifA = {animated: 'a.gif', static: 'a.png', title: 'gif a', url: 'url-a'};
      const gifB = {animated: 'b.gif', static: 'b.png', title: 'gif b', url: 'url-b'};
      const props = {
        ...getDefaultProps(),
        giphyRepository: {
          getGifs: jest.fn().mockResolvedValue([gifA, gifB]),
          resetOffset: jest.fn(),
        } as unknown as GiphyRepository,
      };
      const {getByDisplayValue, getAllByRole, getByRole} = render(
        withThemeAndRootContext(<Giphy {...props} />, rootProviderWrapperWithSearchReworkEnabled),
      );

      await waitFor(() => {
        return expect(props.giphyRepository.getGifs).toHaveBeenCalledWith(inputValue);
      });

      const searchInput = getByDisplayValue(inputValue);
      fireEvent.change(searchInput, {target: {value: 'new search term'}});
      fireEvent.submit(searchInput.closest('form') as HTMLFormElement);

      await waitFor(() => {
        return expect(getAllByRole('button', {name: 'accessibility.giphyModal.selectGif'})).toHaveLength(2);
      });
      expect(getByRole('button', {name: 'accessibility.giphyModal.sendGif'})).toBeDisabled();

      fireEvent.click(getAllByRole('button', {name: 'accessibility.giphyModal.selectGif'})[0]);

      expect(getByRole('button', {name: 'accessibility.giphyModal.sendGif'})).toBeEnabled();
    });

    it('sends the GIF tagged with the query that produced it, not text typed afterward', async () => {
      jest.useFakeTimers({advanceTimers: true});
      try {
        const publishSpy = jest.spyOn(amplify, 'publish');
        const gif = {animated: 'animated.gif', static: 'static.png', title: 'cat', url: 'cat-url'};
        const props = {
          ...getDefaultProps(),
          giphyRepository: {
            getGifs: jest.fn().mockResolvedValue([gif]),
            resetOffset: jest.fn(),
          } as unknown as GiphyRepository,
        };
        const {getByDisplayValue, getByRole} = render(
          withThemeAndRootContext(<Giphy {...props} />, rootProviderWrapperWithSearchReworkEnabled),
        );

        await waitFor(() => {
          return expect(props.giphyRepository.getGifs).toHaveBeenCalledWith(inputValue);
        });

        const searchInput = getByDisplayValue(inputValue);
        fireEvent.change(searchInput, {target: {value: 'typed but not searched yet'}});

        // The debounce window hasn't elapsed, so no search has run for the newly typed text.
        expect(props.giphyRepository.getGifs).not.toHaveBeenCalledWith('typed but not searched yet');

        fireEvent.click(getByRole('button', {name: 'accessibility.giphyModal.sendGif'}));

        expect(publishSpy).toHaveBeenCalledWith(WebAppEvents.EXTENSIONS.GIPHY.SEND, gif.animated, inputValue);
      } finally {
        jest.useRealTimers();
      }
    });
  });
});
