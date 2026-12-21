import React, { Component } from "react";
import Menu from "./components/Menu/Menu";
import { Visualisation } from "./components/Visualisation";
import { FormDefinition } from "@xgovformbuilder/model";
import { FlyoutContext, DataContext } from "./context";
import { FeatureFlagProvider } from "./context/FeatureFlagContext";
import { DesignerApi } from "./api/designerApi";
import { i18n } from "./i18n";
import { Prompt } from "react-router-dom";

type DownloadedAt = string | undefined;

interface Props {
  match?: any;
  location?: any;
  history?: any;
}

interface State {
  id?: any;
  flyoutCount: number;
  loading?: boolean;
  error?: string; // not using as of now
  newConfig?: boolean; // TODO - is this required?
  data?: FormDefinition;
  page?: any;
  updatedAt?: any;
  downloadedAt?: DownloadedAt;
  persona?: any;
}

export default class Designer extends Component<Props, State> {
  state: State = { loading: true, flyoutCount: 0 };

  designerApi = new DesignerApi();

  get id() {
    return this.props.match?.params?.id;
  }

  updateDownloadedAt = (time: DownloadedAt): void => {
    this.setState({ downloadedAt: time });
  };

  // eslint-disable-next-line @typescript-eslint/no-empty-function
  incrementFlyoutCounter = (callback: () => void = () => {}) => {
    let currentCount = this.state.flyoutCount;
    this.setState(
      { flyoutCount: ++currentCount },
      (callback() as unknown) as () => void
    );
  };

  decrementFlyoutCounter = (callback: () => void) => {
    let currentCount = this.state.flyoutCount;
    this.setState(
      { flyoutCount: --currentCount },
      (callback() as unknown) as () => void
    );
  };

  save = async (
    toUpdate: FormDefinition,
    callback: () => void = () => undefined
  ): Promise<FormDefinition | undefined> => {
    try {
      await this.designerApi.save(this.id, toUpdate);
      this.setState(
        {
          data: toUpdate, //optimistic save
          updatedAt: new Date().toLocaleTimeString(),
          error: undefined,
        },
        (callback() as unknown) as () => void
      );
      return toUpdate;
    } catch (e) {
      this.setState({ error: (e as Error).message });
      this.props.history.push({
        pathname: "/save-error",
        state: { id: this.id },
      });
      return undefined;
    }
  };

  updatePageContext = (page: State["page"]) => {
    this.setState({ page });
  };

  componentDidMount() {
    const id = this.props.match?.params?.id;
    this.setState({ id });
    this.designerApi.fetchData(id).then((data) => {
      this.setState({ loading: false, data });
    });
  }

  render() {
    const { flyoutCount, data, loading, error } = this.state;
    const { previewUrl } = window;
    if (loading) {
      return <p>Loading ...</p>;
    }

    const flyoutContextProviderValue = {
      count: flyoutCount,
      increment: this.incrementFlyoutCounter,
      decrement: this.decrementFlyoutCounter as () => void,
    };
    const dataContextProviderValue = {
      data: data as FormDefinition,
      save: (this.save as unknown) as (
        toUpdate: FormDefinition
      ) => Promise<false>,
    };
    return (
      <FeatureFlagProvider>
        <DataContext.Provider value={dataContextProviderValue}>
          <FlyoutContext.Provider value={flyoutContextProviderValue}>
            <div id="designer">
              <Prompt when={!error} message={`${i18n("leaveDesigner")}`} />
              <Menu id={this.id} updateDownloadedAt={this.updateDownloadedAt} />
              <Visualisation
                downloadedAt={this.state.downloadedAt}
                updatedAt={this.state.updatedAt}
                persona={this.state.persona}
                id={this.id}
                previewUrl={previewUrl}
              />
            </div>
          </FlyoutContext.Provider>
        </DataContext.Provider>
      </FeatureFlagProvider>
    ); //
  }
}
