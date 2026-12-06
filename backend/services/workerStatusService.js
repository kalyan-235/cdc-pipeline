
let consumerStatus = "stopped";

const setConsumerStatus = (status) => {
  consumerStatus = status;
};

const getConsumerStatus = () => consumerStatus;

module.exports = {
  setConsumerStatus,
  getConsumerStatus
};
