/*
 * Wire
 * Copyright (C) 2024 Wire Swiss GmbH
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

import {useCallback, useEffect, useMemo} from 'react';

import type {FireAndForgetInvoker} from '@enormora/fire-and-forget';
import {amplify} from 'amplify';

import {Config} from '../../../config';
import {giphySearchReworkFeatureToggleName} from '../../../featureToggles/startupFeatureToggleNames';
import {StartupFeatureToggleName} from '../../../featureToggles/startupFeatureToggles';
import {MessageRepository, OutgoingQuote} from '../../../repositories/conversation/messageRepository';
import {Conversation} from '../../../repositories/entity/conversation';
import {WebAppEvents} from '../../../webAppEvents';

interface UseGiphyProps {
  text: string;
  maxLength: number;
  openGiphy: (inputValue: string) => void;
  generateQuote: () => Promise<OutgoingQuote | undefined>;
  messageRepository: MessageRepository;
  conversation: Conversation;
  cancelMesssageEditing: () => void;
  fireAndForgetInvoker: FireAndForgetInvoker;
  isFeatureToggleEnabled: (featureName: StartupFeatureToggleName) => boolean;
}

type UseGiphyResult = {
  showGiphyButton: boolean;
  handleGifClick: () => void;
  sendGiphy: (gifUrl: string, tag: string) => void;
};
export const useGiphy = ({
  text,
  maxLength,
  openGiphy,
  generateQuote,
  messageRepository,
  conversation,
  cancelMesssageEditing,
  fireAndForgetInvoker,
  isFeatureToggleEnabled,
}: UseGiphyProps): UseGiphyResult => {
  const isGiphySearchReworkEnabled = isFeatureToggleEnabled(giphySearchReworkFeatureToggleName);
  const isMessageFormatButtonsFlagEnabled = Config.getConfig().FEATURE.ENABLE_MESSAGE_FORMAT_BUTTONS;

  // Behind the `giphy-search-rework` toggle so the editable search modal doesn't reach
  // everyone until the rework has been validated. Like the other standalone actions (ping,
  // file/image upload), it only shows while there's no draft: opening it with a drafted
  // message would otherwise run an automatic search for the drafted text.
  const showGiphyButton = useMemo(() => {
    if (isGiphySearchReworkEnabled) {
      return text.length === 0;
    }
    if (isMessageFormatButtonsFlagEnabled) {
      return text.length > 0;
    }
    return text.length > 0 && text.length <= maxLength;
  }, [isGiphySearchReworkEnabled, text.length, maxLength, isMessageFormatButtonsFlagEnabled]);

  const handleGifClick = (): void => {
    return openGiphy(text);
  };

  const sendGiphy = useCallback(
    (gifUrl: string, tag: string): void => {
      fireAndForgetInvoker.fireAndForget(async () => {
        const quoteEntity = await generateQuote();
        fireAndForgetInvoker.fireAndForget(async () => {
          await messageRepository.sendGif(conversation, gifUrl, tag, quoteEntity);
        });
        cancelMesssageEditing();
      });
    },
    [cancelMesssageEditing, conversation, fireAndForgetInvoker, generateQuote, messageRepository],
  );

  useEffect(() => {
    amplify.subscribe(WebAppEvents.EXTENSIONS.GIPHY.SEND, sendGiphy);

    return () => {
      amplify.unsubscribeAll(WebAppEvents.EXTENSIONS.GIPHY.SEND);
    };
  }, [sendGiphy, cancelMesssageEditing]);

  return {
    showGiphyButton,
    handleGifClick,
    sendGiphy,
  };
};
