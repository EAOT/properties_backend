const axios = require('axios');

jest.mock('axios');

describe('WorkersProject Axios Call', () => {
  it('should fetch data from API', async() => {
    axios.get.mockResolvedValue({ data: { message: 'ok' } });

    const response = await axios.get('http://example.com');
    expect(response.data.message).toBe('ok');
  });
});