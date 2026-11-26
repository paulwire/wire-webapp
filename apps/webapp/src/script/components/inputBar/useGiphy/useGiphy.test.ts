/*
 * Wire
 * Copyright (C) 2026 Wire Swiss GmbH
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

import {renderHook} from '@testing-library/react';

import {giphySearchReworkFeatureToggleName} from '../../../featureToggles/startupFeatureToggleNames';
import {Config} from '../../../config';
import {MessageRepository} from '../../../repositories/conversation/messageRepository';
import {Conversation} from '../../../repositories/entity/conversation';

import {useGiphy} from './useGiphy';

const maxLength = 10;

const getDefaultProps = (overrides: Partial<Parameters<typeof useGiphy>[0]> = {}): Parameters<typeof useGiphy>[0] => {
  return {
    text: '',
    maxLength,
    openGiphy: jest.fn(),
    generateQuote: jest.fn(),
    messageRepository: {} as unknown as MessageRepository,
    conversation: {} as unknown as Conversation,
    cancelMesssageEditing: jest.fn(),
    fireAndForgetInvoker: {fireAndForget: jest.fn(), waitUntilAllSettled: jest.fn()},
    isFeatureToggleEnabled: () => {
      return false;
    },
    ...overrides,
  };
};

describe('useGiphy', () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  describe('showGiphyButton', () => {
    it.each([
      ['', true],
      ['hello', false],
    ])(
      'with the giphy-search-rework toggle enabled, only shows the button while there is no draft (text: %s)',
      (text, expected) => {
        jest.spyOn(Config, 'getConfig').mockReturnValue({FEATURE: {}} as ReturnType<typeof Config.getConfig>);

        const {result} = renderHook(() => {
          return useGiphy(
            getDefaultProps({
              text,
              isFeatureToggleEnabled: featureName => {
                return featureName === giphySearchReworkFeatureToggleName;
              },
            }),
          );
        });

        expect(result.current.showGiphyButton).toBe(expected);
      },
    );

    it.each([
      ['', false],
      ['hello', true],
    ])(
      'with the message format buttons feature enabled, shows the button once there is any text (text: %s)',
      (text, expected) => {
        jest.spyOn(Config, 'getConfig').mockReturnValue({
          FEATURE: {ENABLE_MESSAGE_FORMAT_BUTTONS: true},
        } as ReturnType<typeof Config.getConfig>);

        const {result} = renderHook(() => {
          return useGiphy(getDefaultProps({text}));
        });

        expect(result.current.showGiphyButton).toBe(expected);
      },
    );

    it.each([
      ['', false],
      ['short', true],
      ['this text is way too long for giphy', false],
    ])(
      'without the message format buttons feature, shows the button only within the max length (text: %s)',
      (text, expected) => {
        jest.spyOn(Config, 'getConfig').mockReturnValue({FEATURE: {}} as ReturnType<typeof Config.getConfig>);

        const {result} = renderHook(() => {
          return useGiphy(getDefaultProps({text}));
        });

        expect(result.current.showGiphyButton).toBe(expected);
      },
    );
  });
});
